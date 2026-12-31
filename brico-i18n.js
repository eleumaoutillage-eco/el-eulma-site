(function () {
  'use strict';

  var STORAGE_KEY = 'brico_lang';
  var VALID = { ar: 1, fr: 1, en: 1 };

  var FLAGS = {
    ar: '<svg width="20" height="14" viewBox="0 0 30 20" aria-hidden="true" style="border-radius:2px;flex-shrink:0;display:block;box-shadow:0 0 0 1px rgba(0,0,0,.15)"><rect width="15" height="20" fill="#006233"/><rect x="15" width="15" height="20" fill="#fff"/><circle cx="15" cy="10" r="5.2" fill="#d21034"/><circle cx="16.4" cy="10" r="4.1" fill="#fff"/><polygon points="15.8,7.4 16.5,9.3 18.5,9.3 16.9,10.5 17.5,12.4 15.8,11.2 14.2,12.4 14.8,10.5 13.2,9.3 15.2,9.3" fill="#d21034"/></svg>',
    fr: '<svg width="20" height="14" viewBox="0 0 30 20" aria-hidden="true" style="border-radius:2px;flex-shrink:0;display:block;box-shadow:0 0 0 1px rgba(0,0,0,.15)"><rect width="10" height="20" fill="#002395"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ed2939"/></svg>',
    en: '<svg width="20" height="14" viewBox="0 0 30 20" aria-hidden="true" style="border-radius:2px;flex-shrink:0;display:block;box-shadow:0 0 0 1px rgba(0,0,0,.15)"><rect width="30" height="20" fill="#fff"/><rect width="30" height="1.54" y="0" fill="#b22234"/><rect width="30" height="1.54" y="3.08" fill="#b22234"/><rect width="30" height="1.54" y="6.15" fill="#b22234"/><rect width="30" height="1.54" y="9.23" fill="#b22234"/><rect width="30" height="1.54" y="12.31" fill="#b22234"/><rect width="30" height="1.54" y="15.38" fill="#b22234"/><rect width="30" height="1.54" y="18.46" fill="#b22234"/><rect width="12.6" height="10.77" fill="#3c3b6e"/><g fill="#fff"><circle cx="2.2" cy="2" r=".65"/><circle cx="5.2" cy="2" r=".65"/><circle cx="8.2" cy="2" r=".65"/><circle cx="11" cy="2" r=".65"/><circle cx="3.7" cy="3.8" r=".65"/><circle cx="6.7" cy="3.8" r=".65"/><circle cx="9.6" cy="3.8" r=".65"/><circle cx="2.2" cy="5.5" r=".65"/><circle cx="5.2" cy="5.5" r=".65"/><circle cx="8.2" cy="5.5" r=".65"/><circle cx="11" cy="5.5" r=".65"/><circle cx="3.7" cy="7.2" r=".65"/><circle cx="6.7" cy="7.2" r=".65"/><circle cx="9.6" cy="7.2" r=".65"/><circle cx="2.2" cy="9" r=".65"/><circle cx="5.2" cy="9" r=".65"/><circle cx="8.2" cy="9" r=".65"/><circle cx="11" cy="9" r=".65"/></g></svg>'
  };

  var LABELS = {
    ar: { short: 'AR', native: 'العربية', country: 'الجزائر' },
    fr: { short: 'FR', native: 'Français', country: 'France' },
    en: { short: 'EN', native: 'English', country: 'USA' }
  };

  // Exact Arabic -> [French, English] storefront dictionary
  var DICT = {
    // Header & Navigation
    'الرئيسية': ['Accueil', 'Home'],
    'المنتجات': ['Produits', 'Products'],
    'السلة': ['Panier', 'Cart'],
    'تتبع الطلب': ['Suivre commande', 'Track Order'],
    'تتبع الطلبات': ['Suivi des commandes', 'Order Tracking'],
    'دخول': ['Connexion', 'Sign In'],
    'تسجيل الخروج': ['Déconnexion', 'Sign Out'],
    'لوحتي': ['Mon tableau', 'Dashboard'],
    'القائمة الرئيسية': ['Menu principal', 'Main menu'],
    'التنقل السفلي': ['Navigation inférieure', 'Bottom navigation'],
    'فتح القائمة': ['Ouvrir le menu', 'Open menu'],
    'بحث': ['Rechercher', 'Search'],
    'بحث عن منتج': ['Rechercher un produit', 'Search a product'],
    'ابحث': ['Rechercher', 'Search'],
    'ابحث عن المنتجات': ['Rechercher des produits', 'Search products'],
    'ابحث عن المنتجات...': ['Rechercher des produits...', 'Search products...'],
    'ابحث عن منتج...': ['Rechercher un produit...', 'Search a product...'],
    'ابحث في المنتجات': ['Rechercher dans les produits', 'Search products'],
    'ابحث عن منتج بالاسم أو الوصف...': ['Rechercher par nom ou description...', 'Search by name or description...'],
    'تفعيل الوضع الفاتح': ['Activer le mode clair', 'Enable light mode'],
    'تفعيل الوضع الداكن': ['Activer le mode sombre', 'Enable dark mode'],

    // Marquee & Hero
    'مرحباً بكم في متجرنا • توصيل سريع لـ 58 ولاية • الدفع عند الاستلام': [
      'Bienvenue dans notre boutique • Livraison rapide 58 wilayas • Paiement à la livraison',
      'Welcome to our store • Fast delivery across 58 wilayas • Cash on Delivery'
    ],
    'Bienvenue dans notre boutique • Livraison rapide 58 wilayas • Paiement à la livraison': [
      'Bienvenue dans notre boutique • Livraison rapide 58 wilayas • Paiement à la livraison',
      'Welcome to our store • Fast delivery across 58 wilayas • Cash on Delivery'
    ],
    'عروض حصرية 🔥': ['Offres exclusives 🔥', 'Exclusive Deals 🔥'],
    'عتاد احترافي': ['Outillage pro', 'Pro Tools'],
    'عتاد Crown & Bosch الأصلي': ['Outillage Crown & Bosch Original', 'Genuine Crown & Bosch Tools'],
    'فيسوز، شينيور، مول ولنيل وكل الآلات الكهربائية الاحترافية بأفضل الأسعار': [
      'Visseuses, perceuses, meuleuses et tous les outils électriques pros aux meilleurs prix',
      'Cordless drills, rotary hammers, grinders and all pro power tools at the best prices'
    ],
    'فيسوز، شينيور، مول ولنيل • توصيل سريع لـ 58 ولاية': [
      'Visseuses, perceuses, meuleuses • Livraison rapide 58 wilayas',
      'Drills, hammers, grinders • Fast delivery across 58 wilayas'
    ],
    'قوة الورشات بين يديك': ["La puissance de l'atelier entre vos mains", 'Workshop Power in Your Hands'],
    'مناشير، أجهزة ليزر وقياس، بطاريات وحقائب عتاد بتوصيل سريع لـ 58 ولاية': [
      'Scies, lasers et mesures, batteries et coffrets avec livraison rapide 58 wilayas',
      'Saws, laser & measuring tools, batteries and tool kits with fast 58-wilaya delivery'
    ],
    'تسوق الآن': ['Acheter maintenant', 'Shop Now'],
    'الشريحة التالية': ['Diapositive suivante', 'Next slide'],
    'الشريحة السابقة': ['Diapositive précédente', 'Previous slide'],

    // Live Store Categories
    'الكل': ['Tout', 'All'],
    'فيسوز': ['Visseuse', 'Drill Driver'],
    'شينيور': ['Perceuse', 'Hammer Drill'],
    'شينيور وبرفوراتور': ['Perceuse & Perforateur', 'Drill & Rotary Hammer'],
    'مول ولنيل': ['Meuleuse', 'Angle Grinder'],
    'مناشير': ['Scies', 'Saws'],
    'ليزر وقياس': ['Laser & Mesure', 'Laser & Measure'],
    'عدد يدوية': ['Outils à main', 'Hand Tools'],
    'بطاريات وحقائب': ['Batteries & Coffrets', 'Batteries & Kits'],

    // Home & Infinite Scroll
    'وصل حديثاً': ['Nouveautés', 'New Arrivals'],
    'اكتشف أحدث الإضافات لمتجرنا': ['Découvrez nos derniers ajouts', 'Discover our latest additions'],
    'عرض الكل': ['Voir tout', 'View All'],
    'عرض المزيد': ['Voir plus', 'Show More'],
    'جاري تحميل المزيد من المنتجات...': ['Chargement de plus de produits...', 'Loading more products...'],
    'جاري تجهيز المنتجات...': ['Préparation des produits...', 'Preparing products...'],
    'تحميل المزيد': ['Charger plus', 'Load more'],
    'تصفح جميع المنتجات': ['Parcourir tous les produits', 'Browse all products'],
    'العنوان بالتفصيل (اختياري)': ['Adresse détaillée (optionnel)', 'Detailed address (optional)'],
    'العنوان التفصيلي (اختياري)': ['Adresse détaillée (optionnel)', 'Detailed address (optional)'],
    'الاسم واللقب لا يجب أن يحتوي على أرقام': ['Le nom et le prénom ne doivent pas contenir de chiffres', 'First and last name must not contain numbers'],
    'عرض المزيد من المنتجات': ['Charger plus de produits', 'Load more products'],
    'لا توجد منتجات منشورة حالياً، تفضل بزيارة المتجر قريباً.': [
      'Aucun produit publié pour le moment, revenez bientôt.',
      'No products published yet, please visit again soon.'
    ],

    // Product Cards & Details
    'د.ج': ['DA', 'DZD'],
    '0 د.ج': ['0 DA', '0 DZD'],
    'جديد': ['Nouveau', 'New'],
    'تخفيض': ['Promo', 'Sale'],
    'خاص': ['Spécial', 'Special'],
    'مميز': ['Vedette', 'Featured'],
    'شحن مجاني': ['Livraison gratuite', 'Free Shipping'],
    'أضف للسلة': ['Ajouter au panier', 'Add to Cart'],
    'إضافة إلى السلة': ['Ajouter au panier', 'Add to Cart'],
    'اشتري الآن': ['Acheter', 'Buy Now'],
    'اطلب الآن': ['Commander', 'Order Now'],
    'اطلب الآن — الدفع عند الاستلام': [
      'Commander — Paiement à la livraison',
      'Order Now — Cash on Delivery'
    ],
    'توصيل سريع 58 ولاية • الدفع عند الاستلام': [
      'Livraison rapide 58 wilayas • Paiement à la livraison',
      'Fast delivery 58 wilayas • Cash on Delivery'
    ],
    'معاينة المنتج قبل الدفع عند الاستلام': [
      'Vérifiez le produit avant de payer à la livraison',
      'Inspect the product before paying on delivery'
    ],
    'نفذت الكمية': ['Rupture', 'Out of Stock'],
    'نفدت الكمية': ['Rupture', 'Out of Stock'],
    'نفذ': ['Épuisé', 'Sold Out'],
    'متوفر': ['En stock', 'In Stock'],
    'غير متوفر': ['Indisponible', 'Unavailable'],
    'غيرمتوفر': ['Indisponible', 'Unavailable'],
    'هذا المنتج غير متوفر حالياً': ['Ce produit est actuellement indisponible', 'This product is currently unavailable'],
    'الكمية المطلوبة غير متوفرة حالياً في المخزون': [
      'La quantité demandée est indisponible en stock',
      'Requested quantity is not available in stock'
    ],
    'ينتهي العرض خلال:': ["L'offre se termine dans :", 'Offer ends in:'],
    'يوم': ['j', 'd'],
    'ساعة': ['h', 'h'],
    'د': ['min', 'm'],
    'ث': ['s', 's'],
    'الوصف': ['Description', 'Description'],
    'الكمية': ['Quantité', 'Quantity'],
    'اللون': ['Couleur', 'Color'],
    'المقاس': ['Taille', 'Size'],
    'الصورة التالية': ['Image suivante', 'Next image'],
    'الصورة السابقة': ['Image précédente', 'Previous image'],
    'التالي': ['Suivant', 'Next'],
    'السابق': ['Précédent', 'Previous'],
    'منتجات مشابهة': ['Produits similaires', 'Related Products'],
    'التقييمات': ['Avis', 'Reviews'],
    'أبيض': ['Blanc', 'White'],
    'أسود': ['Noir', 'Black'],
    'أحمر': ['Rouge', 'Red'],
    'أخضر': ['Vert', 'Green'],
    'أزرق': ['Bleu', 'Blue'],
    'رمادي': ['Gris', 'Gray'],
    'بيج': ['Beige', 'Beige'],
    'وردي': ['Rose', 'Pink'],

    // Category Page & Filters
    'جميع المنتجات': ['Tous les produits', 'All Products'],
    'التصنيفات': ['Catégories', 'Categories'],
    'تصفية النتائج': ['Filtrer les résultats', 'Filter Results'],
    'تصفية وترتيب النتائج': ['Filtrer et trier', 'Filter & Sort'],
    'ترتيب حسب:': ['Trier par :', 'Sort by:'],
    'الأحدث': ['Plus récents', 'Newest'],
    'الأكثر طلباً': ['Plus populaires', 'Most Popular'],
    'الأقل سعراً': ['Prix croissant', 'Price: Low to High'],
    'الأعلى سعراً': ['Prix décroissant', 'Price: High to Low'],
    'نطاق السعر': ['Fourchette de prix', 'Price Range'],
    'السعر': ['Prix', 'Price'],
    'مسح البحث': ['Effacer la recherche', 'Clear Search'],
    'إعادة تعيين الفلاتر': ['Réinitialiser les filtres', 'Reset Filters'],
    'إلغاء / مسح الكل': ['Tout effacer', 'Clear All'],
    'لا توجد نتائج مطابقة': ['Aucun résultat trouvé', 'No Matching Results'],
    'لم نعثر على أي منتجات تطابق خيارات التصفية الحالية. حاول تغيير الفئة أو نطاق السعر.': [
      "Aucun produit ne correspond aux filtres actuels. Essayez de changer la catégorie ou le prix.",
      'No products match your current filters. Try changing the category or price range.'
    ],
    'منتج': ['produit(s)', 'product(s)'],

    // Cart & Checkout
    'سلة التسوق': ['Panier', 'Shopping Cart'],
    'سلة التسوق فارغة': ['Votre panier est vide', 'Your Cart is Empty'],
    'لم تقم بإضافة أي منتجات بعد، ابدأ رحلة التسوق الآن!': [
      "Vous n'avez encore ajouté aucun produit. Commencez vos achats !",
      "You haven't added any products yet. Start shopping now!"
    ],
    'العودة للمتجر': ['Retour à la boutique', 'Back to Store'],
    'العودة للتسوق': ['Continuer vos achats', 'Continue Shopping'],
    'إزالة من السلة': ['Retirer du panier', 'Remove from Cart'],
    'مجموع المنتجات': ['Sous-total produits', 'Items Subtotal'],
    'المجموع': ['Total', 'Total'],
    'الإجمالي': ['Total', 'Total'],
    'بياناتك': ['Vos infos', 'Your Info'],
    'التوصيل': ['Livraison', 'Delivery'],
    'الدفع': ['Paiement', 'Payment'],
    'التوصيل والدفع': ['Livraison & Paiement', 'Delivery & Payment'],
    'تأكيد الطلب': ['Confirmer la commande', 'Confirm Order'],
    'تأكيد معلومات الطلب': ['Confirmer la commande', 'Confirm Order Details'],
    'أدخل بيانات التواصل': ['Entrez vos coordonnées', 'Enter your contact info'],
    'أين نرسل طلبك؟': ['Où livrer votre commande ?', 'Where should we ship your order?'],
    'راجع طلبك قبل التأكيد': ['Vérifiez votre commande avant confirmation', 'Review your order before confirming'],
    'بيانات الزبون': ['Informations client', 'Customer Information'],
    'الاسم': ['Prénom', 'First Name'],
    'الاسم *': ['Prénom *', 'First Name *'],
    'اللقب': ['Nom', 'Last Name'],
    'اللقب *': ['Nom *', 'Last Name *'],
    'مثال: محمد': ['Ex : Mohamed', 'e.g. Mohamed'],
    'مثال: بن علي': ['Ex : Ben Ali', 'e.g. Ben Ali'],
    'الهاتف': ['Téléphone', 'Phone'],
    'رقم الهاتف': ['Numéro de téléphone', 'Phone Number'],
    'رقم الهاتف *': ['Téléphone *', 'Phone Number *'],
    'رقم الهاتف 1': ['Téléphone 1', 'Phone 1'],
    'رقم الهاتف 1 (الأساسي)': ['Téléphone 1 (principal)', 'Phone 1 (Primary)'],
    'رقم الهاتف 2': ['Téléphone 2', 'Phone 2'],
    'رقم الهاتف 2 (اختياري)': ['Téléphone 2 (optionnel)', 'Phone 2 (optional)'],
    'رقم الهاتف 2 (إضافي / اختياري)': ['Téléphone 2 (supplémentaire / optionnel)', 'Phone 2 (Extra / Optional)'],
    'الهاتف 2': ['Téléphone 2', 'Phone 2'],
    'رقم الهاتف 2 صحيح ✓': ['Numéro 2 valide ✓', 'Second number valid ✓'],
    'رقم الهاتف 2 غير صحيح! يجب أن يتكون من 10 أرقام ويبدأ بـ 05 أو 06 أو 07': [
      'Numéro 2 invalide ! 10 chiffres requis (05, 06 ou 07)',
      'Invalid second phone number! Must be 10 digits starting with 05, 06 or 07'
    ],
    'رقم الهاتف 2 غير صحيح! يجب أن يتكون من 10 أرقام ويبدأ بـ 05 أو 06 أو 07 📱': [
      'Numéro 2 invalide ! 10 chiffres requis (05, 06 ou 07) 📱',
      'Invalid second phone number! Must be 10 digits starting with 05, 06 or 07 📱'
    ],
    'رقم الهاتف 2 يجب أن يتكون من 10 أرقام ويبدأ بـ 05 أو 06 أو 07 📱': [
      'Numéro 2 invalide ! 10 chiffres requis (05, 06 ou 07) 📱',
      'Second phone number must be 10 digits starting with 05, 06 or 07 📱'
    ],
    'أدخل 10 أرقام تبدأ بـ 05 أو 06 أو 07': [
      'Entrez 10 chiffres commençant par 05, 06 ou 07',
      'Enter 10 digits starting with 05, 06 or 07'
    ],
    'رقم الهاتف صحيح ✓': ['Numéro valide ✓', 'Valid phone number ✓'],
    'رقم الهاتف غير صحيح! يجب أن يتكون من 10 أرقام ويبدأ بـ 05 أو 06 أو 07': [
      'Numéro invalide ! 10 chiffres requis (05, 06 ou 07)',
      'Invalid phone number! Must be 10 digits starting with 05, 06 or 07'
    ],
    'البريد': ['E-mail', 'Email'],
    'البريد الإلكتروني (اختياري)': ['E-mail (optionnel)', 'Email (optional)'],
    'البريد الإلكتروني غير صحيح': ['Adresse e-mail invalide', 'Invalid email address'],
    'الولاية': ['Wilaya', 'Wilaya'],
    'الولاية *': ['Wilaya *', 'Wilaya *'],
    'اختر ولايتك': ['Choisissez votre wilaya', 'Choose your wilaya'],
    'اختر الولاية أولاً': ["Choisissez d'abord la wilaya", 'Choose wilaya first'],
    'البلدية': ['Commune', 'Municipality'],
    'البلدية *': ['Commune *', 'Municipality *'],
    'اختر البلدية': ['Choisissez la commune', 'Choose municipality'],
    'اختر...': ['Choisir...', 'Select...'],
    'الولاية والبلدية': ['Wilaya et Commune', 'Wilaya & Municipality'],
    'العنوان': ['Adresse', 'Address'],
    'العنوان بالتفصيل *': ['Adresse détaillée *', 'Detailed Address *'],
    'العنوان التفصيلي *': ['Adresse détaillée *', 'Detailed Address *'],
    'الحي، الشارع، رقم المنزل...': ['Quartier, rue, n° de maison...', 'District, street, house number...'],
    'طريقة الاستلام': ['Mode de livraison', 'Delivery Method'],
    'توصيل للمنزل': ['Livraison à domicile', 'Home Delivery'],
    'توصيل للمكتب': ['Stop Desk (bureau)', 'Office Pickup'],
    'استلام من المكتب': ['Retrait au bureau', 'Office Pickup'],
    'مكتب التوصيل': ['Bureau de livraison', 'Delivery Office'],
    'طريقة الدفع': ['Mode de paiement', 'Payment Method'],
    'الدفع عند الاستلام': ['Paiement à la livraison', 'Cash on Delivery'],
    'عند الاستلام': ['À la livraison', 'On Delivery'],
    'بريدي موب': ['BaridiMob', 'BaridiMob'],
    'صاحب الحساب': ['Titulaire du compte', 'Account Holder'],
    'رقم العملية / الوصل (اختياري)': ['N° de transaction / reçu (optionnel)', 'Transaction / receipt # (optional)'],
    'نسخ': ['Copier', 'Copy'],
    'تم نسخ رقم RIP ✅': ['RIP copié ✅', 'RIP copied ✅'],
    'مجاني': ['Gratuit', 'Free'],
    'الملخص': ['Résumé', 'Summary'],
    'تعديل': ['Modifier', 'Edit'],
    'رجوع': ['Retour', 'Back'],
    'التالي: التوصيل': ['Suivant : Livraison', 'Next: Delivery'],
    'مراجعة الطلب': ['Vérifier la commande', 'Review Order'],
    'أوافق على الشروط والأحكام *': ["J'accepte les conditions générales *", 'I agree to the terms & conditions *'],
    'احفظ كود التتبع': ['Enregistrez votre code de suivi', 'Save your tracking code'],
    'محفوظ لتتبع طلبك ✓': ['Enregistré pour suivre votre commande ✓', 'Saved to track your order ✓'],
    'تتبع طلبي الآن': ['Suivre ma commande', 'Track My Order'],
    'سيتم تحديد السعر الدقيق عند اختيار الولاية في الصفحة التالية': [
      'Le tarif exact sera affiché après sélection de la wilaya',
      'Exact shipping cost will be calculated after choosing your wilaya'
    ],
    'يرجى إدخال الاسم': ['Veuillez entrer votre prénom', 'Please enter your first name'],
    'يرجى إدخال اللقب': ['Veuillez entrer votre nom', 'Please enter your last name'],
    'يرجى اختيار الولاية والبلدية وكتابة العنوان': [
      'Veuillez choisir la wilaya, la commune et indiquer votre adresse',
      'Please choose wilaya, municipality and enter your address'
    ],

    // Order Tracking
    'تتبع حالة طلبك': ['Suivez votre commande', 'Track Your Order'],
    'أدخل رقم الهاتف فقط الذي سجلت به الطلب لمتابعة حالته فوراً': [
      'Entrez le numéro de téléphone utilisé pour suivre votre commande instantanément',
      'Enter the phone number used for your order to check its status instantly'
    ],
    'مثال: 0550123456': ['Ex : 0550123456', 'e.g. 0550123456'],
    'جاري البحث...': ['Recherche en cours...', 'Searching...'],
    'جاري التحقق': ['Vérification...', 'Verifying...'],
    'تم استلام طلبك وهو قيد المراجعة حالياً من قبل فريقنا.': [
      'Votre commande a été reçue et est en cours de vérification.',
      'Your order has been received and is being reviewed by our team.'
    ],
    'قيد التوصيل': ['En cours de livraison', 'Out for Delivery'],
    'لقد خرج طلبك مع عامل التوصيل، سيتم الاتصال بك قريباً.': [
      'Votre commande est en route, le livreur vous contactera bientôt.',
      'Your order is on the way; the courier will contact you shortly.'
    ],
    'تم التسليم': ['Livré', 'Delivered'],
    'تم التوصيل': ['Livré', 'Delivered'],
    'تم الشحن': ['Expédié', 'Shipped'],
    'تم تسليم الطلب بنجاح. شكراً لثقتكم بنا!': [
      'Commande livrée avec succès. Merci pour votre confiance !',
      'Order delivered successfully. Thank you for your trust!'
    ],
    'ملغي / روتور': ['Annulé / Retour', 'Cancelled / Returned'],
    'عذراً، تم إلغاء هذا الطلب أو تعذر توصيله.': [
      'Désolé, cette commande a été annulée ou n’a pas pu être livrée.',
      'Sorry, this order was cancelled or could not be delivered.'
    ],
    'لم نجد أي طلب بهذا الرقم': ['Aucune commande trouvée avec ce numéro', 'No order found with this number'],
    'تأكد من كتابة رقم الهاتف بشكل صحيح.': [
      'Vérifiez que le numéro de téléphone est correct.',
      'Please make sure the phone number is entered correctly.'
    ],

    // Footer & Social
    'فيسبوك': ['Facebook', 'Facebook'],
    'إنستغرام': ['Instagram', 'Instagram'],
    'تيك توك': ['TikTok', 'TikTok']
  };

  var PATTERNS = [
    {
      re: /^تم العثور على\s+(\d+)\s*منتج$/,
      fr: '$1 produits trouvés',
      en: '$1 products found'
    },
    {
      re: /^المنتجات\s*\((\d+)\)$/,
      fr: 'Produits ($1)',
      en: 'Products ($1)'
    },
    {
      re: /^نتائج البحث عن\s+"?([^"]+)"?$/,
      fr: 'Résultats pour « $1 »',
      en: 'Search results for "$1"'
    },
    {
      re: /^(.+)\s*—\s*جميع الحقوق محفوظة$/,
      fr: '$1 — Tous droits réservés',
      en: '$1 — All rights reserved'
    },
    {
      re: /^التاريخ:\s*(.+)$/,
      fr: 'Date : $1',
      en: 'Date: $1'
    },
    {
      re: /^الولاية:\s*(.+)$/,
      fr: 'Wilaya : $1',
      en: 'Wilaya: $1'
    },
    {
      re: /^اللون:\s*(.+)$/,
      fr: 'Couleur : $1',
      en: 'Color: $1'
    },
    {
      re: /^المقاس:\s*(.+)$/,
      fr: 'Taille : $1',
      en: 'Size: $1'
    },
    {
      re: /^يرجى إدخال:\s*(.+)$/,
      fr: 'Veuillez remplir : $1',
      en: 'Please enter: $1'
    },
    {
      re: /^الانتقال إلى الشريحة\s+(\d+)$/,
      fr: 'Aller à la diapositive $1',
      en: 'Go to slide $1'
    },
    {
      re: /^([0-9٠-٩.,\s]+)\s*د\.ج$/,
      fr: '$1 DA',
      en: '$1 DZD'
    }
  ];

  var origText = new WeakMap();
  var origAttrs = new WeakMap();
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, NOSCRIPT: 1 };

  var currentLang = 'ar';
  try {
    var saved = localStorage.getItem(STORAGE_KEY);
    if (saved && VALID[saved]) currentLang = saved;
  } catch (e) {}

  function translateStr(raw, lang) {
    if (!raw || typeof raw !== 'string') return raw;
    if (lang === 'ar') return raw;
    var trimmed = raw.trim();
    if (!trimmed) return raw;
    var idx = lang === 'fr' ? 0 : 1;

    var lead = raw.slice(0, raw.indexOf(trimmed));
    var trail = raw.slice(raw.indexOf(trimmed) + trimmed.length);

    if (DICT[trimmed]) {
      return lead + DICT[trimmed][idx] + trail;
    }
    for (var i = 0; i < PATTERNS.length; i++) {
      var p = PATTERNS[i];
      if (p.re.test(trimmed)) {
        return lead + trimmed.replace(p.re, p[lang]) + trail;
      }
    }
    // Inline currency suffix inside longer text (e.g. "الشحن: 600 د.ج")
    if (trimmed.indexOf('د.ج') !== -1) {
      var repl = trimmed.replace(/د\.ج/g, lang === 'fr' ? 'DA' : 'DZD');
      return lead + repl + trail;
    }
    return raw;
  }

  function isSkipped(node) {
    var el = node.nodeType === 1 ? node : node.parentElement;
    while (el) {
      if (SKIP_TAGS[el.tagName]) return true;
      if (el.getAttribute && el.getAttribute('data-no-i18n') === 'true') return true;
      el = el.parentElement;
    }
    return false;
  }

  function processTextNode(node, lang) {
    if (!node || node.nodeType !== 3) return;
    if (isSkipped(node)) return;
    var val = node.nodeValue;
    if (!val || !val.trim()) return;

    var base = origText.get(node);
    if (base === undefined) {
      // Capture original text only once; if already translated, keep stored original
      origText.set(node, val);
      base = val;
    } else if (lang === 'ar' && val !== base) {
      node.nodeValue = base;
      return;
    }

    var next = lang === 'ar' ? base : translateStr(base, lang);
    if (val !== next) {
      node.nodeValue = next;
    }
  }

  function processElementAttrs(el, lang) {
    if (!el || el.nodeType !== 1) return;
    if (SKIP_TAGS[el.tagName]) return;
    if (el.getAttribute && el.getAttribute('data-no-i18n') === 'true') return;
    var map = origAttrs.get(el);
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (!el.hasAttribute(a)) continue;
      var cur = el.getAttribute(a);
      if (!cur) continue;
      if (!map) {
        map = {};
        origAttrs.set(el, map);
      }
      if (map[a] === undefined) {
        map[a] = cur;
      }
      var next = lang === 'ar' ? map[a] : translateStr(map[a], lang);
      if (cur !== next) {
        el.setAttribute(a, next);
      }
    }
  }

  var translating = false;
  function walkAndTranslate(root, lang) {
    if (!root || translating) return;
    translating = true;
    try {
      if (root.nodeType === 3) {
        processTextNode(root, lang);
      } else if (root.nodeType === 1) {
        processElementAttrs(root, lang);
        var walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null);
        var n;
        while ((n = walker.nextNode())) {
          if (n.nodeType === 3) processTextNode(n, lang);
          else processElementAttrs(n, lang);
        }
      }
    } finally {
      translating = false;
    }
  }

  function applyDocLang(lang) {
    var html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    if (lang === 'fr') {
      document.title = '19 BRICO – Boutique en ligne algérienne & livraison rapide';
    } else if (lang === 'en') {
      document.title = '19 BRICO – Algerian Online Store & Fast Delivery';
    } else {
      document.title = '19 BRICO – متجر إلكتروني جزائري وتوصيل سريع';
    }
  }

  function updateButtons() {
    var btns = document.querySelectorAll('[data-brico-lang-btn]');
    var info = LABELS[currentLang];
    for (var i = 0; i < btns.length; i++) {
      btns[i].innerHTML =
        FLAGS[currentLang] +
        '<span class="brico-lang-code">' + info.short + '</span>' +
        '<svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true" style="opacity:.8;flex-shrink:0"><path d="M2.5 4.5L6 8l3.5-3.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      btns[i].setAttribute('aria-label', info.native + ' (' + info.country + ')');
      btns[i].setAttribute('title', info.native + ' (' + info.country + ')');
    }
  }

  var menuEl = null;
  var activeBtn = null;

  function closeMenu() {
    if (menuEl && menuEl.parentNode) {
      menuEl.parentNode.removeChild(menuEl);
    }
    menuEl = null;
    if (activeBtn) {
      activeBtn.setAttribute('aria-expanded', 'false');
      activeBtn = null;
    }
  }

  function openMenu(btn) {
    if (menuEl && activeBtn === btn) {
      closeMenu();
      return;
    }
    closeMenu();
    activeBtn = btn;
    btn.setAttribute('aria-expanded', 'true');

    var rect = btn.getBoundingClientRect();
    var m = document.createElement('div');
    m.className = 'brico-lang-menu';
    m.setAttribute('role', 'menu');
    m.setAttribute('data-no-i18n', 'true');

    var order = ['ar', 'fr', 'en'];
    var html = '';
    for (var i = 0; i < order.length; i++) {
      var code = order[i];
      var item = LABELS[code];
      var sel = code === currentLang;
      html +=
        '<button type="button" role="menuitem" class="brico-lang-opt' + (sel ? ' is-active' : '') + '" data-lang="' + code + '">' +
        FLAGS[code] +
        '<span class="brico-lang-opt-txt">' +
        '<span class="brico-lang-opt-name">' + item.native + '</span>' +
        '<span class="brico-lang-opt-sub">' + item.country + '</span>' +
        '</span>' +
        (sel ? '<span class="brico-lang-check" aria-hidden="true">✓</span>' : '') +
        '</button>';
    }
    m.innerHTML = html;

    m.addEventListener('click', function (ev) {
      var target = ev.target && ev.target.closest ? ev.target.closest('[data-lang]') : null;
      if (!target) return;
      ev.stopPropagation();
      var chosen = target.getAttribute('data-lang');
      closeMenu();
      setLang(chosen);
    });

    document.body.appendChild(m);
    menuEl = m;

    // Position cleanly inside viewport
    var mw = 178;
    var left = rect.left;
    if (left + mw > window.innerWidth - 8) left = window.innerWidth - mw - 8;
    if (left < 8) left = 8;
    m.style.top = (rect.bottom + 6) + 'px';
    m.style.left = left + 'px';
  }

  function setLang(lang) {
    if (!VALID[lang]) return;
    currentLang = lang;
    try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) {}
    applyDocLang(lang);
    updateButtons();
    if (document.body) {
      walkAndTranslate(document.body, lang);
    }
    if (lang !== 'ar') {
      startObserver();
    }
    try {
      window.dispatchEvent(new CustomEvent('brico-lang-change', { detail: { lang: lang } }));
    } catch (e) {}
  }

  // Batch DOM mutations in animation frame so scrolling stays 60fps
  var pending = new Set();
  var rafId = 0;
  function flushPending() {
    rafId = 0;
    if (currentLang === 'ar') {
      pending.clear();
      return;
    }
    pending.forEach(function (n) {
      if (n && n.isConnected) walkAndTranslate(n, currentLang);
    });
    pending.clear();
  }

  var observer = null;
  function startObserver() {
    if (observer || typeof MutationObserver === 'undefined' || !document.body) return;
    observer = new MutationObserver(function (muts) {
      if (translating || currentLang === 'ar') return;
      for (var i = 0; i < muts.length; i++) {
        var mu = muts[i];
        if (mu.type === 'childList') {
          for (var j = 0; j < mu.addedNodes.length; j++) {
            var nd = mu.addedNodes[j];
            if (nd.nodeType === 1 || nd.nodeType === 3) pending.add(nd);
          }
        } else if (mu.type === 'characterData' && mu.target) {
          // Reset stored original only when React updates the text to Arabic
          if (/[\u0600-\u06FF]/.test(mu.target.nodeValue || '')) {
            origText.set(mu.target, mu.target.nodeValue);
          }
          pending.add(mu.target);
        }
      }
      if (pending.size && !rafId) {
        rafId = requestAnimationFrame(flushPending);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  // Global event listeners for menu dismissal
  document.addEventListener('click', function (ev) {
    if (!menuEl) return;
    if (menuEl.contains(ev.target)) return;
    if (activeBtn && activeBtn.contains(ev.target)) return;
    closeMenu();
  }, true);
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && menuEl) closeMenu();
  });
  window.addEventListener('resize', closeMenu, { passive: true });
  window.addEventListener('scroll', closeMenu, { passive: true });

  // Apply lang/dir immediately before React paints
  applyDocLang(currentLang);

  function boot() {
    updateButtons();
    if (currentLang !== 'ar' && document.body) {
      walkAndTranslate(document.body, currentLang);
      startObserver();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.__bricoI18n = {
    getLang: function () { return currentLang; },
    setLang: setLang,
    openMenu: openMenu,
    closeMenu: closeMenu,
    flagSvg: function (code) { return FLAGS[code] || FLAGS.ar; },
    shortLabel: function (code) { return (LABELS[code] || LABELS.ar).short; },
    apply: function () {
      updateButtons();
      if (document.body) walkAndTranslate(document.body, currentLang);
    }
  };
})();
