from decimal import Decimal
from sqlalchemy.orm import Session

from app.models import (
    Category,
    Coupon,
    Inventory,
    Permission,
    PrintingMethod,
    Product,
    ProductAttribute,
    ProductImage,
    ProductPricingRule,
    Role,
    ShippingMethod,
    User,
)
from app.security.auth import hash_password


def seed_database(db: Session) -> None:
    # 1. Roles & Permissions
    roles_data = [
        ("super_admin", "Full platform administrator"),
        ("admin", "Store & catalog administrator"),
        ("production_manager", "Artwork review & production queue manager"),
        ("sales_manager", "Quotations & corporate accounts manager"),
        ("customer", "Registered storefront customer"),
    ]
    roles = {}
    for r_name, r_desc in roles_data:
        role = db.query(Role).filter(Role.name == r_name).first()
        if not role:
            role = Role(name=r_name, description=r_desc)
            db.add(role)
            db.flush()
        roles[r_name] = role

    perm_codes = [
        "products.manage",
        "categories.manage",
        "pricing.manage",
        "orders.manage",
        "quotations.manage",
        "production.manage",
        "artwork.review",
        "payments.manage",
        "reports.view",
        "users.manage",
    ]
    all_perms = []
    for code in perm_codes:
        p = db.query(Permission).filter(Permission.code == code).first()
        if not p:
            p = Permission(code=code, description=f"Permission to {code}")
            db.add(p)
            db.flush()
        all_perms.append(p)

    if not roles["super_admin"].permissions:
        roles["super_admin"].permissions = all_perms
        roles["admin"].permissions = all_perms

    # Default Admin User (for initial setup; change password in production)
    admin_email = "admin@evasignage.ae"
    if not db.query(User).filter(User.email == admin_email).first():
        db.add(
            User(
                email=admin_email,
                password_hash=hash_password("EvaAdmin@2026"),
                full_name="EVA Store Administrator",
                phone="+971508456400",
                role_id=roles["super_admin"].id,
                is_active=True,
                is_verified=True,
            )
        )

    # 2. Printing Methods
    printing_methods = [
        ("uv_print", "UV Digital Print", "طباعة UV رقمية", "Full-color high-resolution UV printing directly on surface.", 35, 1.75, 0, 1.25),
        ("screen_print", "Screen Printing", "طباعة سلك سكرين", "Durable spot-color ink ideal for medium and bulk runs.", 60, 1.10, 0.45, 0.90),
        ("laser_engrave", "Laser Engraving", "حفر بالليزر", "Permanent precision engraving for metal, wood, and leather.", 45, 2.20, 0, 1.50),
        ("sublimation", "Full-Wrap Sublimation", "طباعة حرارية كاملة", "Vibrant edge-to-edge full-color sublimation for mugs & drinkware.", 25, 2.00, 0, 1.00),
        ("embroidery", "Embroidery", "تطريز فاخر", "Multi-thread corporate logo embroidery for apparel & bags.", 75, 3.50, 0.50, 2.00),
        ("offset_digital", "Offset / Digital Commercial Print", "طباعة أوفست ورقمية", "Commercial press printing for stationery, books & packaging.", 30, 0.65, 0, 0.40),
        ("deboss_foil", "Debossing / Foil Stamping", "بصمة حرارية / فويل", "Executive blind deboss or gold/silver foil stamping.", 95, 2.50, 0, 1.50),
    ]
    for code, name, name_ar, desc, setup, unit, color_fee, side_fee in printing_methods:
        if not db.query(PrintingMethod).filter(PrintingMethod.code == code).first():
            db.add(
                PrintingMethod(
                    code=code,
                    name=name,
                    name_ar=name_ar,
                    description=desc,
                    setup_fee=Decimal(str(setup)),
                    per_unit_fee=Decimal(str(unit)),
                    per_extra_color_fee=Decimal(str(color_fee)),
                    extra_side_fee=Decimal(str(side_fee)),
                    is_active=True,
                )
            )

    # 3. Shipping Methods (UAE Emirates + Verified EVA Branches)
    shipping_methods = [
        (
            "uae_standard",
            "UAE Standard Courier Delivery",
            "توصيل قياسي داخل الإمارات",
            "Doorstep delivery across all 7 UAE Emirates.",
            "delivery",
            25,
            1000,
            {
                "Ras Al Khaimah": 15,
                "Dubai": 25,
                "Sharjah": 25,
                "Ajman": 25,
                "Umm Al Quwain": 20,
                "Abu Dhabi": 35,
                "Fujairah": 30,
            },
            "2-4 business days after production",
        ),
        (
            "uae_express",
            "UAE Express Next-Day Delivery",
            "توصيل سريع في اليوم التالي",
            "Priority courier dispatch upon production completion.",
            "delivery",
            55,
            2500,
            {
                "Ras Al Khaimah": 35,
                "Dubai": 45,
                "Sharjah": 45,
                "Ajman": 45,
                "Umm Al Quwain": 40,
                "Abu Dhabi": 65,
                "Fujairah": 55,
            },
            "1 business day after production",
        ),
        (
            "pickup_rak",
            "Branch Pickup – Ras Al Khaimah (Al Nakheel)",
            "استلام من الفرع - رأس الخيمة (النخيل)",
            "EVA Advertising, Opposite Immigration, Al Nakheel, Ras Al Khaimah.",
            "pickup",
            0,
            None,
            None,
            "Ready upon QC completion",
        ),
        (
            "pickup_dubai",
            "Branch Pickup – Dubai (Al Karama)",
            "استلام من الفرع - دبي (الكرامة)",
            "EVA Advertising – Dubai, 39th Street, Al Karama, Dubai.",
            "pickup",
            0,
            None,
            None,
            "1 business day after production",
        ),
    ]
    for code, name, name_ar, desc, mtype, base, free_above, rates, eta in shipping_methods:
        if not db.query(ShippingMethod).filter(ShippingMethod.code == code).first():
            db.add(
                ShippingMethod(
                    code=code,
                    name=name,
                    name_ar=name_ar,
                    description=desc,
                    method_type=mtype,
                    base_cost=Decimal(str(base)),
                    free_above_amount=Decimal(str(free_above)) if free_above is not None else None,
                    emirate_rates=rates,
                    estimated_days=eta,
                    is_active=True,
                )
            )

    # 4. Eight Core Product Categories
    categories_data = [
        ("Customized Pens", "أقلام مخصصة", "customized-pens", "Promotional plastic, executive metal, stylus, eco-friendly, and gift pen sets.", "أقلام دعائية ومعدنية فاخرة وصديقة للبيئة مع طباعة الشعار.", "/images/products/pen.svg", 1),
        ("Customized Mugs & Drinkware", "أكواب ومشروبات مخصصة", "customized-mugs-drinkware", "Ceramic mugs, magic mugs, stainless steel tumblers, water bottles, and thermal flasks.", "أكواب سيراميك وأكواب سحرية وزجاجات حرارية مخصصة.", "/images/products/mug.svg", 2),
        ("Notebooks & Books", "دفاتر وكتب مخصصة", "notebooks-books", "Executive hardcover journals, spiral notebooks, company profiles, catalogues, and manuals.", "دفاتر تنفيذية ومذكرات وكتيبات الشركات والكتالوجات.", "/images/products/notebook.svg", 3),
        ("Corporate Stationery", "قرطاسية الشركات", "corporate-stationery", "Business cards, letterheads, envelopes, folders, calendars, certificates, and ID cards.", "بطاقات أعمال وأوراق رسمية ومغلفات وملفات وتقويمات.", "/images/products/stationery.svg", 4),
        ("Promotional Products", "منتجات ترويجية", "promotional-products", "Keychains, USB drives, lanyards, badges, desk accessories, and mouse pads.", "ميداليات وفلاشات وبطاقات وحبال تعليق وهدايا دعائية.", "/images/products/promo.svg", 5),
        ("Bags & Packaging", "حقائب وتغليف مخصص", "bags-packaging", "Paper bags, canvas totes, non-woven bags, luxury gift boxes, and custom product tags.", "حقائب ورقية وقماشية وصناديق هدايا وتغليف مخصص.", "/images/products/bag.svg", 6),
        ("Corporate Gift Sets", "أطقم هدايا الشركات", "corporate-gift-sets", "Executive gift boxes, employee welcome kits, exhibition giveaway kits, and VIP bundles.", "صناديق هدايا تنفيذية وحقائب ترحيب الموظفين وهدايا VIP.", "/images/products/giftset.svg", 7),
        ("Apparel", "ملابس مطبوعة", "apparel", "Custom printed T-shirts, corporate polo shirts, uniforms, caps, hoodies, and event apparel.", "تيشيرتات وبولو وزي موحد وقبعات وهوديز للشركات والفعاليات.", "/images/products/apparel.svg", 8),
    ]
    cat_map = {}
    for name, name_ar, slug, desc, desc_ar, img, order in categories_data:
        cat = db.query(Category).filter(Category.slug == slug).first()
        if not cat:
            cat = Category(
                name=name,
                name_ar=name_ar,
                slug=slug,
                description=desc,
                description_ar=desc_ar,
                image_url=img,
                sort_order=order,
                seo_title=f"{name} in UAE | EVA Signage",
                seo_description=desc,
            )
            db.add(cat)
            db.flush()
        cat_map[slug] = cat

    # 5. Configurable Starter Catalog (All prices admin-configurable)
    products_seed = [
        {
            "sku": "EVA-MUG-CER-01",
            "name": "Custom Printed Ceramic Mug (330ml)",
            "name_ar": "كوب سيراميك مطبوع مخصص (330 مل)",
            "slug": "custom-printed-ceramic-mug",
            "category": "customized-mugs-drinkware",
            "short_description": "AAA-grade glossy ceramic mug ready for single-side, double-side, or full-wrap branding.",
            "short_description_ar": "كوب سيراميك فاخر قابل للطباعة من جهة واحدة أو جهتين أو طباعة كاملة.",
            "description": "High-gloss 11oz (330ml) commercial ceramic mug engineered for corporate branding, events, and client gifting. Dishwasher-safe coating with crisp logo reproduction. Prices are configurable by EVA administration.",
            "description_ar": "كوب سيراميك عالي الجودة بسعة 330 مل مثالي للعلامات التجارية والهدايا المؤسسية والفعاليات.",
            "material": "AAA-Grade Glazed Ceramic",
            "material_ar": "سيراميك فاخر مصقول",
            "colors": [
                {"name": "Pure White", "hex": "#FFFFFF"},
                {"name": "Matte Black", "hex": "#18181B"},
                {"name": "Navy Blue", "hex": "#1E3A8A"},
                {"name": "Crimson Red", "hex": "#B91C1C"},
            ],
            "sizes": ["330ml (11oz)", "450ml (15oz)"],
            "printing_area": "200mm x 85mm (Full Wrap) / 80mm x 80mm (Single/Double Side)",
            "methods": ["sublimation", "uv_print", "screen_print"],
            "packaging": [
                {"code": "standard_box", "name": "Individual White Gift Box", "fee": 0},
                {"code": "branded_sleeve", "name": "Custom Printed Box Sleeve", "fee": 3.5},
                {"code": "luxury_foam", "name": "Luxury Black Foam Presentation Box", "fee": 8.0},
            ],
            "finishing": [
                {"code": "gloss", "name": "Standard Gloss Finish", "fee": 0},
                {"code": "matte", "name": "Soft Matte Coating", "fee": 2.0},
            ],
            "min_qty": 25,
            "lead_days": 4,
            "base_price": 18.00,
            "prep_fee": 25.00,
            "tiers": [(25, 49, 18.00), (50, 99, 15.50), (100, 249, 13.00), (250, 499, 11.25), (500, 999, 9.80), (1000, None, 8.50)],
            "image": "/images/products/mug.svg",
            "featured": True,
            "designer_config": {"box": {"x": 28, "y": 30, "w": 44, "h": 42}},
            "attrs": [("Capacity", "330ml / 11oz"), ("Dishwasher Safe", "Yes"), ("Print Sides", "Single / Double / Full Wrap")],
        },
        {
            "sku": "EVA-PEN-MET-01",
            "name": "Executive Metal Branded Pen",
            "name_ar": "قلم معدني تنفيذي بشعار الشركة",
            "slug": "executive-metal-branded-pen",
            "category": "customized-pens",
            "short_description": "Weighted matte-anodized aluminum barrel pen with precision laser engraving or UV print.",
            "short_description_ar": "قلم معدني أنيق مناسب للحفر بالليزر أو الطباعة الرقمية.",
            "description": "Sleek executive ballpoint pen with smooth German-style blue/black ink refill, chrome clip, and precision barrel branding area.",
            "description_ar": "قلم حبر جاف تنفيذي بتصميم فاخر ومشبك كروم مع إمكانية الحفر بالليزر.",
            "material": "Anodized Aluminum & Chrome Trim",
            "material_ar": "ألمنيوم مؤكسد وتفاصيل كروم",
            "colors": [
                {"name": "Charcoal Black", "hex": "#1F2937"},
                {"name": "Brushed Silver", "hex": "#CBD5E1"},
                {"name": "Royal Navy", "hex": "#1E3A8A"},
                {"name": "Champagne Gold", "hex": "#D4AF37"},
            ],
            "sizes": ["140mm Standard"],
            "printing_area": "45mm x 6mm (Barrel)",
            "methods": ["laser_engrave", "uv_print", "screen_print"],
            "packaging": [
                {"code": "polybag", "name": "Individual Poly Sleeve", "fee": 0},
                {"code": "velvet_pouch", "name": "Black Velvet Pouch", "fee": 2.5},
                {"code": "gift_case", "name": "Hard Executive Pen Case", "fee": 6.5},
            ],
            "finishing": [{"code": "standard", "name": "Matte Anodized", "fee": 0}],
            "min_qty": 50,
            "lead_days": 3,
            "base_price": 9.50,
            "prep_fee": 20.00,
            "tiers": [(50, 99, 9.50), (100, 249, 8.00), (250, 499, 6.75), (500, 999, 5.90), (1000, None, 4.95)],
            "image": "/images/products/pen.svg",
            "featured": True,
            "designer_config": {"box": {"x": 22, "y": 42, "w": 56, "h": 16}},
            "attrs": [("Ink Color", "Blue / Black"), ("Mechanism", "Twist / Click"), ("Branding", "Laser Engraving / UV")],
        },
        {
            "sku": "EVA-NBK-EXE-01",
            "name": "A5 Executive Hardcover Branded Notebook",
            "name_ar": "دفتر ملاحظات تنفيذي بغلاف صلب A5",
            "slug": "executive-hardcover-notebook-a5",
            "category": "notebooks-books",
            "short_description": "Soft-touch PU leather A5 hardcover journal with 192 cream ruled pages and ribbon bookmark.",
            "short_description_ar": "دفتر A5 بغلاف جلد صناعي ناعم مع 192 صفحة مسطرة وشريط فاصل.",
            "description": "Designed for conferences, corporate onboarding, and executive gifting. Supports blind debossing, gold/silver foil stamping, and full-color UV logo print.",
            "description_ar": "مصمم للمؤتمرات والهدايا التنفيذية، يدعم البصمة الحرارية والفويل الذهبي وطباعة UV.",
            "material": "Thermo-PU Leather Cover, 80gsm Cream Paper",
            "material_ar": "جلد صناعي فاخر، ورق كريمي 80 جم",
            "colors": [
                {"name": "Obsidian Black", "hex": "#171717"},
                {"name": "Slate Grey", "hex": "#475569"},
                {"name": "Midnight Navy", "hex": "#0F172A"},
                {"name": "Warm Tan", "hex": "#92400E"},
            ],
            "sizes": ["A5 (148 x 210mm)", "B5 (176 x 250mm)"],
            "printing_area": "100mm x 140mm (Front Cover)",
            "methods": ["deboss_foil", "uv_print", "screen_print"],
            "packaging": [
                {"code": "standard", "name": "Individual Protective Sleeve", "fee": 0},
                {"code": "belly_band", "name": "Custom Printed Paper Belly Band", "fee": 3.0},
                {"code": "gift_box", "name": "Rigid Black Gift Box", "fee": 9.0},
            ],
            "finishing": [
                {"code": "blind_deboss", "name": "Blind Deboss", "fee": 0},
                {"code": "gold_foil", "name": "Gold / Silver Foil", "fee": 3.5},
            ],
            "min_qty": 25,
            "lead_days": 5,
            "base_price": 32.00,
            "prep_fee": 35.00,
            "tiers": [(25, 49, 32.00), (50, 99, 28.00), (100, 249, 24.50), (250, 499, 21.00), (500, None, 18.50)],
            "image": "/images/products/notebook.svg",
            "featured": True,
            "designer_config": {"box": {"x": 26, "y": 24, "w": 48, "h": 52}},
            "attrs": [("Pages", "192 Ruled Cream Pages"), ("Closure", "Elastic Band + Pen Loop"), ("Size", "A5 / B5")],
        },
        {
            "sku": "EVA-STN-BC-01",
            "name": "Premium Velvet Laminated Business Cards",
            "name_ar": "بطاقات أعمال فاخرة بتغليف مخملي",
            "slug": "premium-business-cards",
            "category": "corporate-stationery",
            "short_description": "400gsm art card with matte/velvet lamination and optional spot UV or metallic foil.",
            "short_description_ar": "ورق كوشيه 400 جم مع سلوفان مخملي وخيارات UV موضعي أو فويل.",
            "description": "Sharp commercial offset & digital business cards produced in EVA Signage's UAE print studio. Available single-sided or double-sided with custom finishing.",
            "description_ar": "بطاقات أعمال احترافية بجودة طباعة عالية للوجهين مع خيارات تشطيب متعددة.",
            "material": "400gsm Coated Art Card",
            "material_ar": "ورق مقوى 400 جم",
            "colors": [{"name": "Custom Full-Color CMYK", "hex": "#F8FAFC"}],
            "sizes": ["90 x 55mm (UAE Standard)", "85 x 55mm (EU Standard)"],
            "printing_area": "Full Bleed (90 x 55mm + 3mm bleed)",
            "methods": ["offset_digital", "deboss_foil"],
            "packaging": [{"code": "card_box", "name": "Clear Acrylic Card Box (per 100)", "fee": 0}],
            "finishing": [
                {"code": "matte_lam", "name": "Matte Lamination", "fee": 0},
                {"code": "velvet_spot_uv", "name": "Velvet Soft-Touch + Spot UV", "fee": 0.25},
                {"code": "gold_foil", "name": "Raised Gold/Silver Foil", "fee": 0.40},
            ],
            "min_qty": 100,
            "lead_days": 2,
            "base_price": 0.65,
            "prep_fee": 15.00,
            "tiers": [(100, 249, 0.65), (250, 499, 0.48), (500, 999, 0.35), (1000, None, 0.24)],
            "image": "/images/products/stationery.svg",
            "featured": True,
            "designer_config": {"box": {"x": 18, "y": 28, "w": 64, "h": 44}},
            "attrs": [("Paper Weight", "400gsm"), ("Color Mode", "Full CMYK"), ("Turnaround", "2 Business Days")],
        },
        {
            "sku": "EVA-PRM-LAN-01",
            "name": "Custom Sublimated Lanyard with Metal Clip",
            "name_ar": "حبل تعليق بطاقات مطبوع بالكامل",
            "slug": "custom-sublimated-lanyard",
            "category": "promotional-products",
            "short_description": "20mm satin polyester lanyard with safety breakaway and swivel metal hook for events & staff IDs.",
            "short_description_ar": "حبل تعليق بطاقات بعرض 20 مم مع مشبك معدني وقفل أمان للفعاليات والموظفين.",
            "description": "Edge-to-edge full-color dye-sublimation lanyards for exhibitions, corporate campuses, and conferences across the UAE.",
            "description_ar": "طباعة حرارية كاملة بالألوان على قماش بوليستر ناعم مثالي للمعارض والمؤتمرات.",
            "material": "20mm Satin Polyester + Nickel Swivel Hook",
            "material_ar": "بوليستر ساتان 20 مم مع مشبك معدني",
            "colors": [
                {"name": "White Base (Full Print)", "hex": "#FFFFFF"},
                {"name": "Charcoal", "hex": "#27272A"},
                {"name": "Corporate Blue", "hex": "#1D4ED8"},
            ],
            "sizes": ["20mm x 900mm", "25mm x 900mm"],
            "printing_area": "Full Strap Front & Back",
            "methods": ["sublimation", "screen_print"],
            "packaging": [
                {"code": "bulk", "name": "Bundled in Packs of 50", "fee": 0},
                {"code": "id_holder", "name": "Include Rigid PVC ID Card Holder", "fee": 2.0},
            ],
            "finishing": [{"code": "safety_buckle", "name": "Safety Breakaway Buckle", "fee": 0.5}],
            "min_qty": 50,
            "lead_days": 4,
            "base_price": 6.50,
            "prep_fee": 20.00,
            "tiers": [(50, 99, 6.50), (100, 249, 5.25), (250, 499, 4.40), (500, None, 3.60)],
            "image": "/images/products/promo.svg",
            "featured": False,
            "designer_config": {"box": {"x": 30, "y": 22, "w": 40, "h": 56}},
            "attrs": [("Width", "20mm / 25mm"), ("Attachment", "Metal Swivel J-Hook"), ("Safety", "Optional Breakaway")],
        },
        {
            "sku": "EVA-BAG-TOT-01",
            "name": "Heavyweight Canvas Corporate Tote Bag",
            "name_ar": "حقيبة قماش كانفس سميكة مطبوعة",
            "slug": "heavyweight-canvas-tote-bag",
            "category": "bags-packaging",
            "short_description": "340gsm natural cotton canvas tote bag with reinforced handles for events, retail & gifting.",
            "short_description_ar": "حقيبة قطن كانفس 340 جم بمقابض مقواة مثالية للمعارض والتجزئة.",
            "description": "Eco-conscious reusable cotton canvas tote with generous front and back print area for crisp screen printing or full-color heat transfer.",
            "description_ar": "حقيبة قماشية صديقة للبيئة قابلة لإعادة الاستخدام بمساحة طباعة واسعة.",
            "material": "340gsm (12oz) Natural Cotton Canvas",
            "material_ar": "قماش كانفس قطني 340 جم",
            "colors": [
                {"name": "Natural Ecru", "hex": "#F5F0E6"},
                {"name": "Jet Black", "hex": "#18181B"},
                {"name": "Navy", "hex": "#1E3A8A"},
            ],
            "sizes": ["38 x 42cm", "38 x 42 x 10cm (Gusset)"],
            "printing_area": "260mm x 280mm (Front / Back)",
            "methods": ["screen_print", "uv_print", "embroidery"],
            "packaging": [{"code": "bulk_carton", "name": "Bulk Packed in Carton", "fee": 0}],
            "finishing": [{"code": "standard", "name": "Reinforced Cross-Stitch Handles", "fee": 0}],
            "min_qty": 50,
            "lead_days": 5,
            "base_price": 16.00,
            "prep_fee": 35.00,
            "tiers": [(50, 99, 16.00), (100, 249, 13.50), (250, 499, 11.50), (500, None, 9.80)],
            "image": "/images/products/bag.svg",
            "featured": True,
            "designer_config": {"box": {"x": 26, "y": 36, "w": 48, "h": 42}},
            "attrs": [("Fabric Weight", "340gsm / 12oz"), ("Handles", "65cm Shoulder Straps"), ("Eco-Friendly", "100% Cotton")],
        },
        {
            "sku": "EVA-GFT-VIP-01",
            "name": "Executive 4-in-1 Corporate Gift Box",
            "name_ar": "صندوق هدايا تنفيذي فاخر (4 قطع)",
            "slug": "executive-corporate-gift-box",
            "category": "corporate-gift-sets",
            "short_description": "Curated magnetic gift box with thermal flask, A5 PU notebook, metal pen, and keychain.",
            "short_description_ar": "صندوق مغناطيسي فاخر يضم مطرة حرارية ودفتر A5 وقلم معدني وميدالية بشعاركم.",
            "description": "Complete UAE corporate welcome and VIP gifting kit with synchronized laser engraving / UV branding on every item and custom foam insert.",
            "description_ar": "طقم هدايا متكامل للشركات وكبار الشخصيات مع طباعة أو حفر الشعار على جميع القطع والصندوق.",
            "material": "Rigid Magnetic Box + Stainless Steel, PU Leather & Aluminum",
            "material_ar": "صندوق مغناطيسي صلب مع ستانلس ستيل وجلد وألمنيوم",
            "colors": [
                {"name": "All Black Executive", "hex": "#111827"},
                {"name": "Navy & Silver", "hex": "#1E3A8A"},
                {"name": "Graphite Grey", "hex": "#374151"},
            ],
            "sizes": ["320 x 260 x 85mm Box"],
            "printing_area": "Box Lid + All 4 Items Branded",
            "methods": ["laser_engrave", "uv_print", "deboss_foil"],
            "packaging": [
                {"code": "gift_bag", "name": "Matching Laminated Gift Bag Included", "fee": 0},
                {"code": "custom_card", "name": "Add Printed Welcome / Greeting Card", "fee": 4.5},
            ],
            "finishing": [{"code": "foam_cut", "name": "Precision Die-Cut EVA Foam Insert", "fee": 0}],
            "min_qty": 20,
            "lead_days": 6,
            "base_price": 125.00,
            "prep_fee": 50.00,
            "tiers": [(20, 49, 125.00), (50, 99, 110.00), (100, 249, 96.00), (250, None, 85.00)],
            "image": "/images/products/giftset.svg",
            "featured": True,
            "designer_config": {"box": {"x": 24, "y": 26, "w": 52, "h": 46}},
            "attrs": [("Contents", "500ml Flask, A5 Notebook, Metal Pen, Keychain"), ("Box Type", "Magnetic Rigid Box"), ("Branding", "All 4 Items + Box Lid")],
        },
        {
            "sku": "EVA-APP-POL-01",
            "name": "Corporate Pique Polo Shirt (Embroidered / Printed)",
            "name_ar": "قميص بولو للشركات (تطريز أو طباعة)",
            "slug": "corporate-pique-polo-shirt",
            "category": "apparel",
            "short_description": "220gsm breathable combed cotton pique polo tailored for UAE corporate teams & events.",
            "short_description_ar": "قميص بولو قطني 220 جم مريح ومناسب لفرق العمل والفعاليات في الإمارات.",
            "description": "Tailored corporate uniform polo shirt with left-chest embroidery or full back print option. Pre-shrunk breathable fabric ideal for UAE climate.",
            "description_ar": "قميص بولو للزي الموحد مع تطريز شعار الشركة على الصدر أو طباعة على الظهر.",
            "material": "220gsm 100% Combed Cotton Pique",
            "material_ar": "قطن بيكيه ممشط 220 جم",
            "colors": [
                {"name": "Charcoal Black", "hex": "#18181B"},
                {"name": "Crisp White", "hex": "#FFFFFF"},
                {"name": "Navy Blue", "hex": "#1E3A8A"},
                {"name": "Heather Grey", "hex": "#94A3B8"},
            ],
            "sizes": ["S", "M", "L", "XL", "2XL", "3XL"],
            "printing_area": "100mm x 100mm (Left Chest) / 280mm x 320mm (Back)",
            "methods": ["embroidery", "screen_print", "uv_print"],
            "packaging": [{"code": "polybag", "name": "Folded in Individual Polybag", "fee": 0}],
            "finishing": [{"code": "standard", "name": "Reinforced Placket & Collar", "fee": 0}],
            "min_qty": 20,
            "lead_days": 5,
            "base_price": 45.00,
            "prep_fee": 40.00,
            "tiers": [(20, 49, 45.00), (50, 99, 39.00), (100, 249, 34.00), (250, None, 29.50)],
            "image": "/images/products/apparel.svg",
            "featured": True,
            "designer_config": {"box": {"x": 34, "y": 28, "w": 32, "h": 34}},
            "attrs": [("Fabric", "220gsm Cotton Pique"), ("Sizes", "S to 3XL (Assorted)"), ("Branding", "Embroidery / Screen Print")],
        },
        {
            "sku": "EVA-DRK-FLK-01",
            "name": "Vacuum Insulated Thermal Flask (500ml)",
            "name_ar": "مطارة حرارية ستانلس ستيل (500 مل)",
            "slug": "vacuum-insulated-thermal-flask",
            "category": "customized-mugs-drinkware",
            "short_description": "Double-wall 304 stainless steel flask keeping drinks hot 12h / cold 24h with laser engraving.",
            "short_description_ar": "مطارة حرارية مزدوجة الجدار تحفظ الحرارة 12 ساعة والبرودة 24 ساعة.",
            "description": "Premium powder-coated thermal bottle ideal for executive corporate gifts, gyms, and outdoor UAE events.",
            "description_ar": "زجاجة حرارية بطلاء مطفي فاخر مثالية لهدايا الشركات والفعاليات.",
            "material": "304 Food-Grade Stainless Steel",
            "material_ar": "ستانلس ستيل 304 غذائي",
            "colors": [
                {"name": "Matte Black", "hex": "#18181B"},
                {"name": "Arctic White", "hex": "#F8FAFC"},
                {"name": "Midnight Blue", "hex": "#1E3A8A"},
                {"name": "Forest Green", "hex": "#166534"},
            ],
            "sizes": ["500ml", "750ml"],
            "printing_area": "45mm x 120mm (Vertical Laser / UV)",
            "methods": ["laser_engrave", "uv_print"],
            "packaging": [{"code": "cylinder_box", "name": "Individual Kraft / Black Gift Box", "fee": 0}],
            "finishing": [{"code": "powder_coat", "name": "Scratch-Resistant Powder Coat", "fee": 0}],
            "min_qty": 25,
            "lead_days": 4,
            "base_price": 38.00,
            "prep_fee": 30.00,
            "tiers": [(25, 49, 38.00), (50, 99, 33.00), (100, 249, 28.50), (250, None, 24.50)],
            "image": "/images/products/flask.svg",
            "featured": False,
            "designer_config": {"box": {"x": 36, "y": 32, "w": 28, "h": 46}},
            "attrs": [("Insulation", "12h Hot / 24h Cold"), ("Material", "304 Stainless Steel"), ("BPA Free", "Yes")],
        },
    ]

    for item in products_seed:
        if db.query(Product).filter(Product.sku == item["sku"]).first():
            continue
        cat = cat_map[item["category"]]
        prod = Product(
            sku=item["sku"],
            name=item["name"],
            name_ar=item["name_ar"],
            slug=item["slug"],
            category_id=cat.id,
            short_description=item["short_description"],
            short_description_ar=item["short_description_ar"],
            description=item["description"],
            description_ar=item["description_ar"],
            material=item["material"],
            material_ar=item["material_ar"],
            available_colors=item["colors"],
            available_sizes=item["sizes"],
            printing_area=item["printing_area"],
            allowed_printing_methods=item["methods"],
            packaging_options=item["packaging"],
            finishing_options=item["finishing"],
            min_order_qty=item["min_qty"],
            production_lead_time_days=item["lead_days"],
            base_price=Decimal(str(item["base_price"])),
            artwork_prep_fee=Decimal(str(item["prep_fee"])),
            stock_status="made_to_order",
            is_customizable=True,
            requires_artwork_approval=True,
            is_featured=item["featured"],
            designer_config=item["designer_config"],
            seo_title=f"{item['name']} in UAE | EVA Signage",
            seo_description=item["short_description"],
        )
        db.add(prod)
        db.flush()

        db.add(ProductImage(product_id=prod.id, url=item["image"], alt_text=item["name"], view_type="front", sort_order=0, is_primary=True))
        db.add(ProductImage(product_id=prod.id, url=item["image"], alt_text=f"{item['name']} Back View", view_type="back", sort_order=1, is_primary=False))

        for a_name, a_val in item["attrs"]:
            db.add(ProductAttribute(product_id=prod.id, name=a_name, value=a_val))

        for min_q, max_q, u_price in item["tiers"]:
            db.add(
                ProductPricingRule(
                    product_id=prod.id,
                    min_qty=min_q,
                    max_qty=max_q,
                    unit_price=Decimal(str(u_price)),
                    customer_tier="all",
                    is_active=True,
                )
            )

        db.add(Inventory(product_id=prod.id, quantity_on_hand=500, reserved_quantity=0, reorder_threshold=100, track_inventory=False))

    # 6. Starter Coupon
    if not db.query(Coupon).filter(Coupon.code == "EVA10").first():
        db.add(
            Coupon(
                code="EVA10",
                description="10% Corporate Launch Discount on orders above AED 500",
                discount_type="percentage",
                discount_value=Decimal("10.00"),
                min_order_amount=Decimal("500.00"),
                is_active=True,
            )
        )

    db.commit()
