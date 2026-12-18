from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import (
    Customer,
    CustomerAddress,
    Design,
    Order,
    Product,
    Quotation,
    Role,
    User,
    Wishlist,
)
from app.security.auth import (
    UAE_EMIRATES,
    create_access_token,
    get_current_user,
    hash_password,
    log_audit,
    normalize_uae_phone,
    verify_password,
)
from app.services.email import send_email_notification

router = APIRouter(prefix="/api", tags=["Auth & Customer"])


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=200)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    phone: Optional[str] = None
    company_name: Optional[str] = None
    preferred_language: str = "en"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    company_name: Optional[str] = None
    trn_number: Optional[str] = None
    preferred_language: Optional[str] = None


class AddressCreateRequest(BaseModel):
    label: str = "Office"
    address_type: str = "delivery"
    recipient_name: str
    company_name: Optional[str] = None
    phone: str
    emirate: str
    area: str
    building: Optional[str] = None
    landmark: Optional[str] = None
    delivery_instructions: Optional[str] = None
    is_default: bool = False


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


def _serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone,
        "role": user.role.name if user.role else "customer",
        "preferred_language": user.preferred_language,
        "company_name": user.customer.company_name if user.customer else None,
        "trn_number": user.customer.trn_number if user.customer else None,
        "customer_id": user.customer.id if user.customer else None,
        "customer_tier": user.customer.customer_tier if user.customer else "standard",
    }


@router.post("/auth/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="An account with this email already exists.")

    phone_norm = None
    if payload.phone:
        try:
            phone_norm = normalize_uae_phone(payload.phone)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    role = db.query(Role).filter(Role.name == "customer").first()
    if not role:
        role = Role(name="customer", description="Storefront customer")
        db.add(role)
        db.flush()

    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        phone=phone_norm,
        role_id=role.id,
        preferred_language=payload.preferred_language if payload.preferred_language in ("en", "ar") else "en",
        is_active=True,
    )
    db.add(user)
    db.flush()

    customer = Customer(
        user_id=user.id,
        full_name=user.full_name,
        company_name=payload.company_name,
        email=email,
        phone=phone_norm,
    )
    db.add(customer)
    db.flush()

    send_email_notification(
        db,
        event_type="new_registration",
        recipient_email=email,
        subject="Welcome to EVA Signage Online Store",
        body_text=f"Hello {user.full_name},\n\nYour EVA Signage account has been created. You can now save custom designs, request corporate quotations, and track your printing orders online.\n\nEVA Signage UAE | +971 50 845 6400",
        channel="customer",
    )
    log_audit(db, action="user.register", entity_type="user", entity_id=str(user.id), actor=user)
    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": str(user.id), "role": role.name})
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user)}


@router.post("/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = (
        db.query(User)
        .options(joinedload(User.role), joinedload(User.customer))
        .filter(User.email == email, User.deleted_at.is_(None))
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is disabled")

    token = create_access_token({"sub": str(user.id), "role": user.role.name if user.role else "customer"})
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user)}


@router.post("/auth/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if user:
        send_email_notification(
            db,
            event_type="password_reset",
            recipient_email=email,
            subject="EVA Signage Password Reset Request",
            body_text="We received a request to reset your EVA Signage account password. Contact info@evasignage.ae or use your reset link if you requested this.",
            channel="customer",
        )
        db.commit()
    return {"message": "If an account exists for that email, password reset instructions have been queued."}


@router.get("/customer/profile")
def get_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user = db.query(User).options(joinedload(User.role), joinedload(User.customer)).filter(User.id == user.id).first()
    return _serialize_user(user)


@router.put("/customer/profile")
def update_profile(
    payload: ProfileUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name:
        user.full_name = payload.full_name.strip()
    if payload.phone:
        try:
            user.phone = normalize_uae_phone(payload.phone)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
    if payload.preferred_language in ("en", "ar"):
        user.preferred_language = payload.preferred_language

    if not user.customer:
        user.customer = Customer(user_id=user.id, full_name=user.full_name, email=user.email, phone=user.phone)
        db.add(user.customer)

    user.customer.full_name = user.full_name
    user.customer.phone = user.phone
    if payload.company_name is not None:
        user.customer.company_name = payload.company_name
    if payload.trn_number is not None:
        user.customer.trn_number = payload.trn_number

    db.commit()
    db.refresh(user)
    return _serialize_user(user)


@router.get("/customer/addresses")
def list_addresses(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.customer:
        return []
    addrs = db.query(CustomerAddress).filter(CustomerAddress.customer_id == user.customer.id).all()
    return [
        {
            "id": a.id,
            "label": a.label,
            "address_type": a.address_type,
            "recipient_name": a.recipient_name,
            "company_name": a.company_name,
            "phone": a.phone,
            "emirate": a.emirate,
            "area": a.area,
            "building": a.building,
            "landmark": a.landmark,
            "delivery_instructions": a.delivery_instructions,
            "is_default": a.is_default,
        }
        for a in addrs
    ]


@router.post("/customer/addresses", status_code=201)
def add_address(payload: AddressCreateRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.emirate not in UAE_EMIRATES:
        raise HTTPException(status_code=400, detail=f"Emirate must be one of: {', '.join(UAE_EMIRATES)}")
    try:
        phone_norm = normalize_uae_phone(payload.phone)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if not user.customer:
        user.customer = Customer(user_id=user.id, full_name=user.full_name, email=user.email, phone=user.phone)
        db.add(user.customer)
        db.flush()

    if payload.is_default:
        db.query(CustomerAddress).filter(CustomerAddress.customer_id == user.customer.id).update({"is_default": False})

    addr = CustomerAddress(
        customer_id=user.customer.id,
        label=payload.label,
        address_type=payload.address_type,
        recipient_name=payload.recipient_name,
        company_name=payload.company_name,
        phone=phone_norm,
        emirate=payload.emirate,
        area=payload.area,
        building=payload.building,
        landmark=payload.landmark,
        delivery_instructions=payload.delivery_instructions,
        is_default=payload.is_default,
    )
    db.add(addr)
    db.commit()
    db.refresh(addr)
    return {"id": addr.id, "label": addr.label, "emirate": addr.emirate, "area": addr.area}


@router.delete("/customer/addresses/{address_id}")
def delete_address(address_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.customer:
        raise HTTPException(status_code=404, detail="Address not found")
    addr = (
        db.query(CustomerAddress)
        .filter(CustomerAddress.id == address_id, CustomerAddress.customer_id == user.customer.id)
        .first()
    )
    if not addr:
        raise HTTPException(status_code=404, detail="Address not found")
    db.delete(addr)
    db.commit()
    return {"deleted": True}


@router.get("/customer/orders")
def list_customer_orders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(Order).options(joinedload(Order.items), joinedload(Order.production_jobs))
    if user.customer:
        orders = q.filter((Order.customer_id == user.customer.id) | (Order.customer_email == user.email)).order_by(Order.created_at.desc()).all()
    else:
        orders = q.filter(Order.customer_email == user.email).order_by(Order.created_at.desc()).all()
    return [
        {
            "id": o.id,
            "order_number": o.order_number,
            "status": o.status,
            "payment_status": o.payment_status,
            "artwork_approved": o.artwork_approved,
            "currency": o.currency,
            "grand_total": float(o.grand_total),
            "item_count": len(o.items),
            "created_at": o.created_at.isoformat(),
            "items": [
                {
                    "id": i.id,
                    "product_name": i.product_name,
                    "quantity": i.quantity,
                    "line_total": float(i.line_total),
                }
                for i in o.items
            ],
        }
        for o in orders
    ]


@router.get("/customer/quotations")
def list_customer_quotations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    quotes = (
        db.query(Quotation)
        .options(joinedload(Quotation.items))
        .filter(Quotation.email == user.email)
        .order_by(Quotation.created_at.desc())
        .all()
    )
    return [
        {
            "id": q.id,
            "quote_number": q.quote_number,
            "status": q.status,
            "quoted_total": float(q.quoted_total) if q.quoted_total is not None else None,
            "created_at": q.created_at.isoformat(),
            "items": [
                {"product_name": i.product_name, "quantity": i.quantity, "printing_method": i.printing_method}
                for i in q.items
            ],
        }
        for q in quotes
    ]


@router.get("/customer/designs")
def list_customer_designs(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.customer:
        return []
    designs = (
        db.query(Design)
        .filter(Design.customer_id == user.customer.id)
        .order_by(Design.created_at.desc())
        .all()
    )
    return [
        {
            "id": d.id,
            "name": d.name,
            "product_id": d.product_id,
            "selected_color": d.selected_color,
            "printing_method": d.printing_method,
            "print_location": d.print_location,
            "preview_image_url": d.preview_image_url,
            "artwork_file_id": d.artwork_file_id,
            "created_at": d.created_at.isoformat(),
        }
        for d in designs
    ]


@router.get("/customer/wishlist")
def list_wishlist(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.customer:
        return []
    rows = db.query(Wishlist).filter(Wishlist.customer_id == user.customer.id).all()
    product_ids = [r.product_id for r in rows]
    if not product_ids:
        return []
    products = db.query(Product).options(joinedload(Product.images)).filter(Product.id.in_(product_ids)).all()
    return [
        {
            "product_id": p.id,
            "slug": p.slug,
            "name": p.name,
            "name_ar": p.name_ar,
            "base_price": float(p.base_price),
            "min_order_qty": p.min_order_qty,
            "primary_image": p.images[0].url if p.images else "/images/products/mug.svg",
        }
        for p in products
    ]


@router.post("/customer/wishlist/{product_id}")
def add_to_wishlist(product_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.customer:
        user.customer = Customer(user_id=user.id, full_name=user.full_name, email=user.email, phone=user.phone)
        db.add(user.customer)
        db.flush()
    exists = (
        db.query(Wishlist)
        .filter(Wishlist.customer_id == user.customer.id, Wishlist.product_id == product_id)
        .first()
    )
    if not exists:
        db.add(Wishlist(customer_id=user.customer.id, product_id=product_id))
        db.commit()
    return {"saved": True}


@router.delete("/customer/wishlist/{product_id}")
def remove_from_wishlist(product_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.customer:
        return {"removed": True}
    db.query(Wishlist).filter(
        Wishlist.customer_id == user.customer.id,
        Wishlist.product_id == product_id,
    ).delete()
    db.commit()
    return {"removed": True}
