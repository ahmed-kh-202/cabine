import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, doc, setDoc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyANMFx21sdIRMJ5ow9cTzpggdbjY7iVQvM",
  authDomain: "firehermse-app.firebaseapp.com",
  projectId: "firehermse-app",
  storageBucket: "firehermse-app.appspot.com",
  messagingSenderId: "841008617310",
  appId: "1:841008617310:web:2939b78fff5b01c33321cf"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, "ai-studio-repairtntunisian-13e7a5f5-2b91-4801-a37c-7efa8a2cf5f6");
const auth = getAuth(app);

async function seedData() {
  console.log('Authenticating as admin...');
  const userCred = await signInWithEmailAndPassword(auth, 'ahmedkhadher202@gmail.com', '123456');
  console.log('Authenticated successfully as:', userCred.user.email);

  const now = new Date().toISOString();

  // 0. Seed Admin doc first
  console.log('Ensuring Admin whitelist record in Firestore...');
  try {
    await setDoc(doc(db, 'admins', 'ahmedkhadher202@gmail.com'), {
      email: 'ahmedkhadher202@gmail.com',
      role: 'admin',
      addedBy: 'system',
      addedAt: now
    });
    console.log('Admin document verified!');
  } catch (err: any) {
    console.log('Admin doc notice:', err?.message || err);
  }

  // 1. Seed Bookings (public write allowed)
  const bookings = [
    {
      id: 'TN-84920',
      customerName: 'سامي الماجري',
      customerPhone: '+216 98 765 432',
      governorate: 'gabes',
      city: 'قابيس المدينة',
      phoneBrand: 'Apple',
      phoneModel: 'iPhone 13',
      issueType: 'screen',
      description: 'الشاشة مكسورة بشكل كامل والتاتش لا يعمل',
      preferredDate: new Date().toISOString().split('T')[0],
      preferredTimeSlot: '09:00 - 11:00',
      estimatedPrice: 260,
      actualPrice: 260,
      status: 'repairing',
      technicianId: 'TECH-1001',
      imei: '358291049281934',
      warrantyDays: 180,
      partsUsed: ['INV-101'],
      paymentStatus: 'partial',
      paymentMethod: 'cash',
      paidAmount: 100,
      createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
      statusLogs: [
        { status: 'pending', timestamp: new Date(Date.now() - 3600000 * 5).toISOString(), note: 'تم إنشاء الحجز' },
        { status: 'diagnosing', timestamp: new Date(Date.now() - 3600000 * 3).toISOString(), note: 'فحص الشاشة والبوردة', technicianId: 'TECH-1001' },
        { status: 'repairing', timestamp: new Date(Date.now() - 3600000 * 1).toISOString(), note: 'جاري تركيب شاشة OLED جديدة', technicianId: 'TECH-1001' }
      ]
    },
    {
      id: 'TN-57301',
      customerName: 'خالد بن حمودة',
      customerPhone: '+216 25 112 233',
      governorate: 'gabes',
      city: 'شنني',
      phoneBrand: 'Samsung',
      phoneModel: 'Galaxy S22 Ultra',
      issueType: 'battery',
      description: 'البطارية تنتفخ وتفرغ بسرعة كبيرة',
      preferredDate: new Date().toISOString().split('T')[0],
      preferredTimeSlot: '11:00 - 13:00',
      estimatedPrice: 110,
      actualPrice: 110,
      status: 'ready',
      technicianId: 'TECH-1002',
      imei: '352918204928102',
      warrantyDays: 90,
      partsUsed: ['INV-102'],
      paymentStatus: 'paid',
      paymentMethod: 'cash',
      paidAmount: 110,
      createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
      statusLogs: [
        { status: 'pending', timestamp: new Date(Date.now() - 3600000 * 24).toISOString(), note: 'حجز الحريف' },
        { status: 'diagnosing', timestamp: new Date(Date.now() - 3600000 * 20).toISOString(), note: 'فحص نسبة صحة البطارية 62%', technicianId: 'TECH-1002' },
        { status: 'repairing', timestamp: new Date(Date.now() - 3600000 * 10).toISOString(), note: 'تم استبدال البطارية بنجاح', technicianId: 'TECH-1002' },
        { status: 'ready', timestamp: new Date(Date.now() - 3600000 * 2).toISOString(), note: 'الهاتف جاهز للاستلام', technicianId: 'TECH-1002' }
      ]
    },
    {
      id: 'TN-92014',
      customerName: 'مريم الجلاصي',
      customerPhone: '+216 50 889 900',
      governorate: 'gabes',
      city: 'مارث',
      phoneBrand: 'Xiaomi',
      phoneModel: 'Redmi Note 11',
      issueType: 'charging',
      description: 'الهاتف لا يشحن إطلاقاً عند ربط الشاحن',
      preferredDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
      preferredTimeSlot: '14:00 - 16:00',
      estimatedPrice: 45,
      status: 'pending',
      createdAt: new Date().toISOString(),
      statusLogs: [
        { status: 'pending', timestamp: new Date().toISOString(), note: 'تم تقديم طلب حجز جديد' }
      ]
    }
  ];

  console.log('Seeding Bookings...');
  for (const b of bookings) {
    await setDoc(doc(db, 'bookings', b.id), b);
    console.log(`  - Added Booking: ${b.id} (${b.customerName})`);
  }

  // 2. Seed Technicians
  const technicians = [
    {
      id: 'TECH-1001',
      name: 'محمد علي',
      nameFr: 'Mohamed Ali',
      phone: '+216 98 123 456',
      email: 'm.ali@cabine-repair.tn',
      specialty: ['screen', 'battery', 'charging'],
      status: 'active',
      hireDate: '2024-01-15',
      color: '#3b82f6',
      createdAt: now
    },
    {
      id: 'TECH-1002',
      name: 'يوسف القابسي',
      nameFr: 'Youssef Gabsi',
      phone: '+216 22 987 654',
      email: 'youssef@cabine-repair.tn',
      specialty: ['camera', 'sound', 'screen'],
      status: 'active',
      hireDate: '2024-03-01',
      color: '#10b981',
      createdAt: now
    },
    {
      id: 'TECH-1003',
      name: 'أمين التونسي',
      nameFr: 'Amine Tounsi',
      phone: '+216 55 444 333',
      email: 'amine@cabine-repair.tn',
      specialty: ['motherboard', 'charging', 'battery'],
      status: 'active',
      hireDate: '2024-05-10',
      color: '#8b5cf6',
      createdAt: now
    }
  ];

  console.log('Seeding Technicians...');
  for (const t of technicians) {
    try {
      await setDoc(doc(db, 'technicians', t.id), t);
      console.log(`  - Added Technician: ${t.name}`);
    } catch (e: any) {
      console.error(`  - Failed technician ${t.id}:`, e?.message || e);
    }
  }

  // 3. Seed Inventory / Stock
  const inventory = [
    {
      id: 'INV-101',
      name: 'شاشة أصلية آيفون 13 (Original OLED Screen)',
      nameFr: 'Écran Origine iPhone 13 OLED',
      sku: 'SCR-IP13-OLED',
      brand: 'Apple',
      compatibleModels: ['iPhone 13', 'iPhone 13 Pro'],
      category: 'screen',
      qty: 12,
      minQty: 3,
      costPrice: 180,
      sellPrice: 260,
      supplier: 'iParts Tunis',
      location: 'الرف أ - الدرج 1',
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'INV-102',
      name: 'بطارية سامسونج S22 Ultra (Original Battery)',
      nameFr: 'Batterie Originale Samsung S22 Ultra',
      sku: 'BAT-SAM-S22U',
      brand: 'Samsung',
      compatibleModels: ['Galaxy S22 Ultra'],
      category: 'battery',
      qty: 8,
      minQty: 2,
      costPrice: 65,
      sellPrice: 110,
      supplier: 'Sams Parts TN',
      location: 'الرف ب - الدرج 3',
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'INV-103',
      name: 'كونكتور شحن تايب سي (Type-C Flex Port)',
      nameFr: 'Connecteur de Charge Type-C',
      sku: 'CHG-PORT-UNI',
      brand: 'Xiaomi',
      compatibleModels: ['Redmi Note 11', 'Redmi Note 12', 'POCO X3'],
      category: 'charging',
      qty: 25,
      minQty: 5,
      costPrice: 15,
      sellPrice: 45,
      supplier: 'Global Electro Gabes',
      location: 'الرف ج - الدرج 2',
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'INV-104',
      name: 'كاميرا خلفية رئيسية آيفون 14 (Main Rear Camera)',
      nameFr: 'Caméra Arrière iPhone 14',
      sku: 'CAM-IP14-REAR',
      brand: 'Apple',
      compatibleModels: ['iPhone 14'],
      category: 'camera',
      qty: 4,
      minQty: 2,
      costPrice: 140,
      sellPrice: 210,
      supplier: 'iParts Tunis',
      location: 'الرف أ - الدرج 4',
      createdAt: now,
      updatedAt: now
    }
  ];

  console.log('Seeding Inventory...');
  for (const item of inventory) {
    try {
      await setDoc(doc(db, 'inventory', item.id), item);
      console.log(`  - Added Inventory Item: ${item.name}`);
    } catch (e: any) {
      console.error(`  - Failed inventory item ${item.id}:`, e?.message || e);
    }
  }

  console.log('\nSUCCESS! Seeding completed.');
  process.exit(0);
}

seedData().catch((err) => {
  console.error('Seeding Failed:', err);
  process.exit(1);
});
