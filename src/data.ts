/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Booking, IssueType, InventoryItem, Technician } from './types';

export const TUNISIAN_GOVERNORATES = [
  { id: 'tunis', nameAr: 'تونس', nameFr: 'Tunis' },
  { id: 'ariana', nameAr: 'أريانة', nameFr: 'Ariana' },
  { id: 'ben_arous', nameAr: 'بن عروس', nameFr: 'Ben Arous' },
  { id: 'manouba', nameAr: 'منوبة', nameFr: 'Manouba' },
  { id: 'bizerte', nameAr: 'بنزرت', nameFr: 'Bizerte' },
  { id: 'nabeul', nameAr: 'نابل', nameFr: 'Nabeul' },
  { id: 'sousse', nameAr: 'سوسة', nameFr: 'Sousse' },
  { id: 'monastir', nameAr: 'المنستير', nameFr: 'Monastir' },
  { id: 'mahdia', nameAr: 'المهدية', nameFr: 'Mahdia' },
  { id: 'sfax', nameAr: 'صفاقس', nameFr: 'Sfax' },
  { id: 'kairouan', nameAr: 'القيروان', nameFr: 'Kairouan' },
  { id: 'zaghouan', nameAr: 'زغوان', nameFr: 'Zaghouan' },
  { id: 'beja', nameAr: 'باجة', nameFr: 'Béja' },
  { id: 'jendouba', nameAr: 'جندوبة', nameFr: 'Jendouba' },
  { id: 'el_kef', nameAr: 'الكاف', nameFr: 'Le Kef' },
  { id: 'siliana', nameAr: 'سليانة', nameFr: 'Siliana' },
  { id: 'kasserine', nameAr: 'القصرين', nameFr: 'Kasserine' },
  { id: 'sidi_bouzid', nameAr: 'سيدي بوزيد', nameFr: 'Sidi Bouzid' },
  { id: 'gabes', nameAr: 'قابس', nameFr: 'Gabès' },
  { id: 'medenine', nameAr: 'مدنين', nameFr: 'Médenine' },
  { id: 'tataouine', nameAr: 'تطاوين', nameFr: 'Tataouine' },
  { id: 'gafsa', nameAr: 'قفصة', nameFr: 'Gafsa' },
  { id: 'tozeur', nameAr: 'توزر', nameFr: 'Tozeur' },
  { id: 'kebili', nameAr: 'قبلي', nameFr: 'Kébili' },
];

export const PHONE_BRANDS = [
  'Apple',
  'Samsung',
  'Xiaomi',
  'Infinix',
  'Oppo',
  'Realme',
  'Huawei',
  'TECNO'
];

export const BRAND_MODELS: Record<string, string[]> = {
  'Apple': ['iPhone 15 Pro Max', 'iPhone 15', 'iPhone 14 Pro', 'iPhone 13', 'iPhone 12', 'iPhone 11', 'iPhone SE (2022)', 'iPhone X / XS'],
  'Samsung': ['Galaxy S24 Ultra', 'Galaxy S23 FE', 'Galaxy A55 5G', 'Galaxy A35', 'Galaxy A15', 'Galaxy M34', 'Galaxy Ultra S22', 'Galaxy A54'],
  'Xiaomi': ['Redmi Note 13 Pro', 'Redmi Note 12', 'Redmi 13C', 'Poco X6 Pro', 'Xiaomi 14', 'Redmi Note 11', 'Poco F5'],
  'Infinix': ['Hot 40 Pro', 'Smart 8', 'Note 40 Pro', 'Zero 30 5G', 'Hot 30i', 'Note 30'],
  'Oppo': ['Reno 11 F 5G', 'A78', 'A58', 'Reno 10 Pro', 'A18', 'Reno 8 T'],
  'Realme': ['Realme 12 Pro+', 'Realme C67', 'Realme C53', 'Realme 11', 'Realme C30'],
  'Huawei': ['P60 Pro', 'Nova 11i', 'Nova 9 SE', 'Mate 50 Pro', 'Y9a'],
  'TECNO': ['Spark 20 Pro', 'Camon 30', 'Pop 8', 'Pova 6 Neo']
};

export const REPAIR_ISSUES: IssueType[] = [
  {
    id: 'screen',
    nameAr: 'تغيير شاشة مكسورة (ضمان 6 أشهر)',
    nameFr: 'Changement d\'écran cassé (Garantie 6 mois)',
    basePrice: 120,
    estimatedTimeAr: '1 - 2 ساعات',
    estimatedTimeFr: '1 - 2 Heures',
    warrantyDays: 180
  },
  {
    id: 'battery',
    nameAr: 'تغيير بطارية (تفريغ سريع)',
    nameFr: 'Remplacement de batterie',
    basePrice: 60,
    estimatedTimeAr: '30 - 60 دقيقة',
    estimatedTimeFr: '30 - 60 Minutes',
    warrantyDays: 90
  },
  {
    id: 'charging',
    nameAr: 'إصلاح مدخل الشحن (Connecteur)',
    nameFr: 'Port de charge (Connecteur)',
    basePrice: 45,
    estimatedTimeAr: '1 ساعة',
    estimatedTimeFr: '1 Heure',
    warrantyDays: 30
  },
  {
    id: 'water_damage',
    nameAr: 'تنظيف وإصلاح أضرار الماء',
    nameFr: 'Désoxydation / Dégâts d\'eau',
    basePrice: 80,
    estimatedTimeAr: '1 - 2 أيام',
    estimatedTimeFr: '1 - 2 Jours',
    warrantyDays: 30
  },
  {
    id: 'camera',
    nameAr: 'إصلاح الكاميرا الأمامية أو الخلفية',
    nameFr: 'Caméra Avant / Arrière',
    basePrice: 90,
    estimatedTimeAr: '1 - 2 ساعات',
    estimatedTimeFr: '1 - 2 Heures',
    warrantyDays: 60
  },
  {
    id: 'sound',
    nameAr: 'إصلاح الصوت (سماعة، ميكروفون)',
    nameFr: 'Haut-parleur ou Micro muet',
    basePrice: 40,
    estimatedTimeAr: '1 ساعة',
    estimatedTimeFr: '1 Heure',
    warrantyDays: 30
  },
  {
    id: 'software',
    nameAr: 'سوفتوير وفك شفرات (Flashage)',
    nameFr: 'Problème Système / Flashage',
    basePrice: 35,
    estimatedTimeAr: '1 - 3 ساعات',
    estimatedTimeFr: '1 - 3 Heures',
    warrantyDays: 14
  },
  {
    id: 'other',
    nameAr: 'عطل آخر / فحص عام',
    nameFr: 'Autre panne / Diagnostic général',
    basePrice: 30,
    estimatedTimeAr: 'حسب العطل',
    estimatedTimeFr: 'Selon diagnostic',
    warrantyDays: 14
  }
];

export const INITIAL_TECHNICIANS: Technician[] = [
  {
    id: 'TECH-001',
    name: 'وسيم بن علي',
    nameFr: 'Wassim Ben Ali',
    specialty: ['screen', 'battery', 'water_damage'],
    phone: '+216 98 000 111',
    status: 'active',
    hireDate: '2023-03-15',
    color: '#3b82f6',
    createdAt: '2023-03-15T08:00:00Z'
  },
  {
    id: 'TECH-002',
    name: 'فريدة الشابي',
    nameFr: 'Farida Chaabi',
    specialty: ['software', 'charging', 'sound'],
    phone: '+216 55 222 333',
    status: 'active',
    hireDate: '2024-01-10',
    color: '#8b5cf6',
    createdAt: '2024-01-10T08:00:00Z'
  },
  {
    id: 'TECH-003',
    name: 'سامي المرزوقي',
    nameFr: 'Sami Marzougui',
    specialty: ['camera', 'screen', 'other'],
    phone: '+216 29 444 777',
    status: 'active',
    hireDate: '2024-06-01',
    color: '#10b981',
    createdAt: '2024-06-01T08:00:00Z'
  }
];

export const INITIAL_INVENTORY: InventoryItem[] = [
  {
    id: 'INV-001',
    name: 'شاشة iPhone 13 OLED أصلية',
    nameFr: 'Écran iPhone 13 OLED Original',
    sku: 'SCR-IP13-OLED',
    brand: 'Apple',
    compatibleModels: ['iPhone 13'],
    category: 'screen',
    qty: 4,
    minQty: 2,
    costPrice: 140,
    sellPrice: 200,
    supplier: 'TechParts TN',
    location: 'A-1',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'INV-002',
    name: 'شاشة Samsung Galaxy A54 AMOLED',
    nameFr: 'Écran Samsung Galaxy A54 AMOLED',
    sku: 'SCR-SGA54',
    brand: 'Samsung',
    compatibleModels: ['Galaxy A54', 'Galaxy A53'],
    category: 'screen',
    qty: 3,
    minQty: 2,
    costPrice: 85,
    sellPrice: 130,
    supplier: 'Ali Express Import',
    location: 'A-2',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'INV-003',
    name: 'بطارية iPhone 12 / 12 Pro',
    nameFr: 'Batterie iPhone 12 / 12 Pro',
    sku: 'BAT-IP12',
    brand: 'Apple',
    compatibleModels: ['iPhone 12', 'iPhone 12 Pro'],
    category: 'battery',
    qty: 8,
    minQty: 3,
    costPrice: 35,
    sellPrice: 60,
    supplier: 'TechParts TN',
    location: 'B-1',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'INV-004',
    name: 'بطارية Samsung A54 / A55',
    nameFr: 'Batterie Samsung A54/A55',
    sku: 'BAT-SGA54',
    brand: 'Samsung',
    compatibleModels: ['Galaxy A54', 'Galaxy A55 5G'],
    category: 'battery',
    qty: 1,
    minQty: 3,
    costPrice: 28,
    sellPrice: 50,
    supplier: 'Ali Express Import',
    location: 'B-2',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'INV-005',
    name: 'منفذ شحن USB-C Xiaomi / Redmi',
    nameFr: 'Connecteur USB-C Xiaomi / Redmi',
    sku: 'CHG-XIAO-USBC',
    brand: 'Xiaomi',
    compatibleModels: ['Redmi Note 12', 'Redmi Note 13 Pro', 'Poco X6 Pro'],
    category: 'charging',
    qty: 6,
    minQty: 2,
    costPrice: 12,
    sellPrice: 30,
    supplier: 'TechParts TN',
    location: 'C-1',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'INV-006',
    name: 'كاميرا خلفية iPhone 13',
    nameFr: 'Caméra arrière iPhone 13',
    sku: 'CAM-IP13-REAR',
    brand: 'Apple',
    compatibleModels: ['iPhone 13'],
    category: 'camera',
    qty: 2,
    minQty: 1,
    costPrice: 95,
    sellPrice: 150,
    supplier: 'TechParts TN',
    location: 'D-1',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'INV-007',
    name: 'سماعة داخلية Samsung / Xiaomi',
    nameFr: 'Haut-parleur interne Samsung / Xiaomi',
    sku: 'SND-UNIV-01',
    brand: 'Universal',
    compatibleModels: ['Galaxy A54', 'Redmi Note 12', 'Hot 40 Pro'],
    category: 'sound',
    qty: 0,
    minQty: 2,
    costPrice: 8,
    sellPrice: 22,
    supplier: 'Ali Express Import',
    location: 'E-1',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

export const INITIAL_BOOKINGS: Booking[] = [
  {
    id: 'FIX-TN-38910',
    customerName: 'أنيس البجاوي',
    customerPhone: '+216 98 456 123',
    governorate: 'tunis',
    city: 'المنار',
    phoneBrand: 'Apple',
    phoneModel: 'iPhone 13',
    issueType: 'screen',
    description: 'سقط الهاتف من الدرج والشاشة تهشمت بالكامل مع ظهور خطوط ملونة.',
    preferredDate: '2026-07-08',
    preferredTimeSlot: '10:00 - 12:00',
    estimatedPrice: 220,
    actualPrice: 220,
    status: 'pending',
    createdAt: '2026-07-06T14:30:00Z',
    notes: 'الرجاء الاتصال قبل المجيء. العميل يريد شاشة أصلية.',
    statusLogs: [
      { status: 'pending', timestamp: '2026-07-06T14:30:00Z', note: 'تم تسجيل الطلب بنجاح عبر الموقع.' }
    ]
  },
  {
    id: 'FIX-TN-59124',
    customerName: 'سلوى الطرابلسي',
    customerPhone: '+216 22 789 456',
    governorate: 'ariana',
    city: 'النصر 2',
    phoneBrand: 'Samsung',
    phoneModel: 'Galaxy A54',
    issueType: 'battery',
    description: 'البطارية تنفذ بسرعة كبيرة وتسخن عند الشحن.',
    preferredDate: '2026-07-07',
    preferredTimeSlot: '14:00 - 16:00',
    estimatedPrice: 95,
    actualPrice: 90,
    status: 'diagnosing',
    createdAt: '2026-07-06T16:15:00Z',
    notes: 'تم فحص البطارية وتبين أنها منتفخة قليلا ويجب استبدالها فورا لسلامة الهاتف.',
    statusLogs: [
      { status: 'pending', timestamp: '2026-07-06T16:15:00Z', note: 'تم تقديم الطلب.' },
      { status: 'diagnosing', timestamp: '2026-07-07T09:00:00Z', note: 'الهاتف قيد الفحص التقني لدى الفني وسيم.' }
    ]
  },
  {
    id: 'FIX-TN-82012',
    customerName: 'كريم الماجري',
    customerPhone: '+216 55 123 789',
    governorate: 'sousse',
    city: 'سهلول',
    phoneBrand: 'Xiaomi',
    phoneModel: 'Redmi Note 12',
    issueType: 'charging',
    description: 'لا يشحن إلا عند تحريك الشاحن بقوة، والمنفذ يبدو مرتخيا.',
    preferredDate: '2026-07-05',
    preferredTimeSlot: '09:00 - 11:00',
    estimatedPrice: 55,
    actualPrice: 55,
    status: 'delivered',
    createdAt: '2026-07-04T10:00:00Z',
    notes: 'تم تغيير منفذ الشحن بنجاح وتنظيف الجهاز من الداخل. استلم الحريف الهاتف ودفع نقدا.',
    statusLogs: [
      { status: 'pending', timestamp: '2026-07-04T10:00:00Z' },
      { status: 'repairing', timestamp: '2026-07-05T11:00:00Z', note: 'جاري استبدال منفذ الشحن.' },
      { status: 'ready', timestamp: '2026-07-05T13:00:00Z', note: 'الهاتف جاهز للاستلام.' },
      { status: 'delivered', timestamp: '2026-07-05T17:30:00Z', note: 'تم تسليم الجهاز وضمان 30 يوم.' }
    ]
  },
  {
    id: 'FIX-TN-11293',
    customerName: 'مروى بوقرة',
    customerPhone: '+216 94 888 999',
    governorate: 'sfax',
    city: 'طريق تونس كلم 5',
    phoneBrand: 'Apple',
    phoneModel: 'iPhone 15 Pro Max',
    issueType: 'water_damage',
    description: 'سقط في المسبح بالأمس. انطفأ تماما ولا يستجيب للشاحن.',
    preferredDate: '2026-07-08',
    preferredTimeSlot: '16:00 - 18:00',
    estimatedPrice: 180,
    status: 'repairing',
    createdAt: '2026-07-07T08:20:00Z',
    statusLogs: [
      { status: 'pending', timestamp: '2026-07-07T08:20:00Z' },
      { status: 'diagnosing', timestamp: '2026-07-07T09:15:00Z', note: 'تم فتح الهاتف ووضعه في حمام التنظيف الكيميائي لإزالة الترسبات.' },
      { status: 'repairing', timestamp: '2026-07-07T11:30:00Z', note: 'إصلاح بعض المسارات التالفة في اللوحة الأم.' }
    ]
  },
  {
    id: 'FIX-TN-77641',
    customerName: 'بلال الورغي',
    customerPhone: '+216 29 444 555',
    governorate: 'bizerte',
    city: 'منزل بورقيبة',
    phoneBrand: 'Infinix',
    phoneModel: 'Hot 40 Pro',
    issueType: 'software',
    description: 'الهاتف عالق على شعار الشركة ولا يفتح بعد التحديث الأخير.',
    preferredDate: '2026-07-09',
    preferredTimeSlot: '11:00 - 13:00',
    estimatedPrice: 50,
    status: 'pending',
    createdAt: '2026-07-07T09:45:00Z',
    statusLogs: [
      { status: 'pending', timestamp: '2026-07-07T09:45:00Z', note: 'تم حجز موعد لتفليش الهاتف وإعادة ضبط المصنع.' }
    ]
  }
];

export const FAQ_ITEMS = [
  {
    qAr: 'كم من الوقت يستغرق إصلاح هاتفي في العادة؟',
    qFr: 'Combien de temps prend la réparation ?',
    aAr: 'أكثر من 85% من عمليات الصيانة (مثل استبدال الشاشة أو البطارية) تتم في أقل من ساعة واحدة (60 دقيقة) بالتمام والكمال في ورشتنا بولاية قابس. بالنسبة للأعطال المعقدة في اللوحة الأم، يستغرق الأمر من 24 إلى 48 ساعة كحد أقصى.',
    aFr: 'Plus de 85% des réparations courantes (écran cassé, batterie usée) sont effectuées en moins d\'une heure (60 minutes) chrono dans notre atelier à Gabès. Pour les pannes de carte mère complexes, comptez 24 à 48 heures au maximum.'
  },
  {
    qAr: 'ماذا يحدث إذا تبيّن أن هاتفي غير قابل للإصلاح؟',
    qFr: 'Et si mon téléphone n\'est pas réparable ?',
    aAr: 'شعارنا الدائم هو: "لا إصلاح، لا رسوم!". الفحص الأولي وتشخيص العطل مجاني تماماً 100%. إذا تبين للفريق الهندسي أن الهاتف تالف بالكامل وغير قابل للإصلاح، فلن تلتزم بدفع أي مليم، وتسترجع جهازك فوراً.',
    aFr: 'Chez Cabine Repair, nous appliquons la règle stricte du "Pas de réparation, pas de frais !". Le diagnostic initial est 100% gratuit. Si l\'appareil s\'avère techniquement irréparable, vous récupérez votre mobile sans payer le moindre millime.'
  },
  {
    qAr: 'ماذا لو لم أكن راضياً تماماً عن الإصلاح أو واجهت مشكلة لاحقاً؟',
    qFr: 'Et si je ne suis pas satisfait ou si un problème survient ?',
    aAr: 'رضاك هو أولويتنا القصوى! نوفر لك ضماناً كتابياً معتمداً وموثقاً يصل إلى 6 أشهر كاملة على الشاشات و90 يوماً على البطاريات. إذا واجهت أي مشكلة بعد الاستلام، نقوم بفحص جهازك وإصلاحه بأولوية قصوى ومجاناً، أو استرداد أموالك كاملة.',
    aFr: 'Votre satisfaction est garantie par contrat ! Tous nos écrans sont garantis 6 mois et nos batteries 90 jours. En cas de moindre anomalie après réparation, nous reprenons votre appareil en priorité absolue et gratuitement, ou nous vous remboursons intégralement.'
  },
  {
    qAr: 'كيف تضمنون جودة وأصلية قطع الغيار المستعملة؟',
    qFr: 'Comment puis-je être sûr de la qualité des pièces ?',
    aAr: 'نحن نتعامل حصرياً مع مزودي قطع غيار معتمدين ومصنعين رسميين. نضمن لك شاشات أوليد (OLED) أصلية، وبطاريات عالية الكثافة مطابقة للمواصفات المصنعية بنسبة 100%. لك الحق الكامل في معاينة القطعة الجديدة وفحص الختم والباركود الخاص بها قبل التركيب.',
    aFr: 'Nous utilisons uniquement des pièces détachées certifiées d\'origine ou de grade Premium (écrans OLED haute fidélité, batteries haute densité). Vous disposez d\'un droit de regard complet pour inspecter la pièce et sa certification d\'authenticité avant son montage.'
  }
];

export const TESTIMONIALS = [
  {
    name: 'رياض العياري',
    roleAr: 'حريف من أريانة',
    roleFr: 'Client de l\'Ariana',
    stars: 5,
    commentAr: 'خدمة سريعة واحترافية للغاية! قمت بتغيير شاشة iPhone 13 في أقل من ساعة وبسعر منافس جداً مقارنة بالمحلات الأخرى. أنصح بهم بشدة.',
    commentFr: 'Service rapide et très professionnel ! J\'ai changé l\'écran de mon iPhone 13 en moins d\'une heure à un prix très compétitif. Je recommande vivement.'
  },
  {
    name: 'نهال الماجري',
    roleAr: 'حريفة من سوسة',
    roleFr: 'Cliente de Sousse',
    stars: 5,
    commentAr: 'ميزة تتبع الهاتف بالرمز رائعة جداً، كنت أعرف متى تم فحص الهاتف ومتى جهز للاستلام. والبطارية الجديدة تعمل بشكل ممتاز الآن.',
    commentFr: 'Le suivi en ligne avec le code est génial ! Je savais exactement quand mon téléphone a été diagnostiqué et réparé. La nouvelle batterie marche parfaitement.'
  },
  {
    name: 'يسين الشاهد',
    roleAr: 'حريف من صفاقس',
    roleFr: 'Client de Sfax',
    stars: 4,
    commentAr: 'صلحت عندهم هاتف جالاكسي طاح في الماء. العملية خذات يومين والحمد لله تليفوني رجع يخدم كأنه جديد وبسعر معقول برشة.',
    commentFr: 'Téléphone Galaxy réparé suite à une chute dans l\'eau. Ça a pris deux jours et mon téléphone fonctionne à nouveau comme neuf. Prix très raisonnable.'
  }
];
