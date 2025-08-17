# نظام إدارة المشاريع وتسجيل الدوام

نظام شامل لإدارة المشاريع وتسجيل الدوام مع نظام صلاحيات متقدم، مبني بتقنيات الويب الحديثة ومتكامل مع Firebase.

## المميزات الرئيسية

### 🏢 إدارة المكاتب المتعددة
- **القامشلي**: المقر الرئيسي
- **دمشق**: المكتب الفرعي
- **الإدارة العامة**: للمدراء العامين

### 👥 نظام الصلاحيات المتقدم
- **مدير عام**: صلاحيات كاملة لجميع المكاتب والأقسام
- **مدير تنفيذي**: إدارة مكتبه فقط مع صلاحيات محدودة
- **موظف**: عرض البيانات المسموحة وإدارة دوامه الشخصي
- **قائد فريق**: إدارة الفريق والمهام

### 📊 لوحة التحكم التفاعلية
- إحصائيات مباشرة ومحدثة
- رسوم بيانية تفاعلية
- تقارير مفصلة
- نشاط المستخدمين في الوقت الفعلي

### ⏰ نظام تسجيل الدوام الشامل
- تسجيل الحضور والانصراف
- إدارة فترات الاستراحة
- تقارير الدوام الأسبوعية والشهرية
- تقويم الدوام التفاعلي
- إحصائيات الحضور والغياب

### 📁 إدارة الملفات والمستندات
- رفع الملفات بالسحب والإفلات
- معاينة الملفات (صور، فيديو، PDF)
- تنظيم الملفات في مجلدات
- نظام المشاركة والصلاحيات
- البحث المتقدم في الملفات

### 🚀 إدارة المشاريع
- إنشاء وإدارة المشاريع
- تتبع التقدم والمعالم
- إدارة المهام بنظام Kanban
- تخصيص الفرق والموارد
- تقارير الإنتاجية

## التقنيات المستخدمة

### Frontend
- **HTML5**: هيكل الصفحات
- **CSS3**: التصميم والانتقالات الديناميكية
- **JavaScript ES6+**: المنطق والتفاعل
- **Chart.js**: الرسوم البيانية
- **Font Awesome**: الأيقونات
- **Google Fonts (Cairo)**: الخطوط العربية

### Backend & Database
- **Firebase Firestore**: قاعدة البيانات
- **Firebase Authentication**: المصادقة
- **Firebase Storage**: تخزين الملفات
- **Firebase Hosting**: الاستضافة

## هيكل قاعدة البيانات

### المجموعات الرئيسية

#### `users` - بيانات المستخدمين
```javascript
{
  name: "اسم المستخدم",
  email: "user@example.com",
  role: "admin|manager|employee|team_leader",
  office: "qamishli|damascus|general",
  department: "القسم",
  skills: ["المهارات"],
  permissions: ["الصلاحيات"],
  status: "active|inactive|suspended",
  createdAt: timestamp,
  updatedAt: timestamp
}
```

#### `projects` - المشاريع
```javascript
{
  name: "اسم المشروع",
  description: "وصف المشروع",
  office: "qamishli|damascus",
  status: "active|completed|paused|cancelled",
  progress: 65, // نسبة الإنجاز
  startDate: timestamp,
  endDate: timestamp,
  ownerId: "userId",
  teamMembers: ["userId1", "userId2"],
  budget: 50000,
  createdAt: timestamp,
  updatedAt: timestamp
}
```

#### `tasks` - المهام
```javascript
{
  title: "عنوان المهمة",
  description: "وصف المهمة",
  projectId: "projectID",
  assigneeId: "userId",
  status: "pending|in_progress|completed|delayed",
  priority: "low|medium|high",
  dueDate: timestamp,
  estimatedHours: 10,
  actualHours: 8,
  createdAt: timestamp,
  updatedAt: timestamp
}
```

#### `attendance` - سجل الدوام
```javascript
{
  userId: "userId",
  userName: "اسم المستخدم",
  office: "qamishli|damascus",
  date: timestamp,
  checkIn: timestamp,
  checkOut: timestamp,
  breakStart: timestamp,
  breakEnd: timestamp,
  totalBreakTime: 30, // بالدقائق
  status: "present|absent|late|early_leave",
  createdAt: timestamp
}
```

#### `files` - الملفات والمستندات
```javascript
{
  name: "اسم الملف",
  type: "image|video|audio|document|folder",
  size: 1024000, // بالبايت
  path: "مسار المجلد",
  downloadURL: "رابط التحميل",
  office: "qamishli|damascus",
  ownerId: "userId",
  shared: true|false,
  tags: ["العلامات"],
  createdAt: timestamp,
  updatedAt: timestamp
}
```

## إعداد المشروع

### متطلبات النظام
- متصفح ويب حديث يدعم ES6+
- اتصال بالإنترنت
- حساب Firebase

### خطوات التشغيل

1. **استنساخ المشروع**
```bash
git clone [repository-url]
cd project-management-system
```

2. **إعداد Firebase**
   - إنشاء مشروع جديد في Firebase Console
   - تفعيل Firestore Database
   - تفعيل Authentication
   - تفعيل Storage
   - نسخ إعدادات Firebase

3. **تحديث إعدادات Firebase**
   - فتح الملفات: `index.html`, `login.html`, `dashboard.html`, `attendance.html`, `admin.html`, `files.html`
   - تحديث `firebaseConfig` بالإعدادات الخاصة بك

4. **تشغيل المشروع**
   - فتح `index.html` في المتصفح
   - أو استخدام خادم محلي مثل Live Server

## استخدام النظام

### تسجيل الدخول
يمكن استخدام الحسابات التجريبية التالية:

- **مدير عام**: `admin@zela.com` / `admin123`
- **مدير تنفيذي**: `manager@zela.com` / `manager123`  
- **موظف**: `employee@zela.com` / `employee123`

### الصفحات الرئيسية

1. **الصفحة الرئيسية** (`index.html`)
   - اختيار المكتب (القامشلي أو دمشق)
   - إحصائيات سريعة

2. **تسجيل الدخول** (`login.html`)
   - نظام مصادقة آمن
   - دخول سريع للتجربة
   - استعادة كلمة المرور

3. **لوحة التحكم** (`dashboard.html`)
   - إحصائيات شاملة
   - إدارة المشاريع والمهام
   - النشاط الأخير

4. **تسجيل الدوام** (`attendance.html`)
   - تسجيل الحضور والانصراف
   - إدارة الاستراحات
   - تقارير الدوام

5. **إدارة الصلاحيات** (`admin.html`)
   - إدارة المستخدمين
   - تحديد الأدوار والصلاحيات
   - إحصائيات الإدارة

6. **إدارة الملفات** (`files.html`)
   - رفع وتنظيم الملفات
   - معاينة المحتوى
   - إدارة المجلدات

## المميزات المتقدمة

### 🎨 التصميم المتجاوب
- يعمل على جميع الأجهزة (كمبيوتر، تابلت، هاتف)
- تصميم عربي أصيل
- انتقالات سلسة وجذابة

### 🔒 الأمان والصلاحيات
- تشفير البيانات
- صلاحيات متدرجة
- حماية من الوصول غير المصرح

### ⚡ الأداء
- تحميل سريع
- تحديث مباشر للبيانات
- ذاكرة تخزين مؤقت ذكية

### 📱 تجربة مستخدم محسنة
- واجهة سهلة الاستخدام
- اختصارات لوحة المفاتيح
- رسائل تأكيد واضحة

## الصيانة والتطوير

### إضافة مميزات جديدة
1. إنشاء الواجهة في HTML
2. إضافة الأنماط في CSS
3. تطوير المنطق في JavaScript
4. تحديث قاعدة البيانات إذا لزم الأمر

### النسخ الاحتياطي
- Firebase يوفر نسخ احتياطي تلقائي
- يمكن تصدير البيانات من Firestore Console

### المراقبة
- Firebase Analytics لتتبع الاستخدام
- Firebase Performance لمراقبة الأداء
- Firebase Crashlytics لتتبع الأخطاء

## الدعم والمساعدة

### المشاكل الشائعة

**مشكلة**: لا يمكن تسجيل الدخول
**الحل**: التأكد من صحة البريد الإلكتروني وكلمة المرور، والتأكد من تفعيل Authentication في Firebase

**مشكلة**: لا تظهر البيانات
**الحل**: التأكد من إعدادات Firestore والصلاحيات

**مشكلة**: لا يمكن رفع الملفات
**الحل**: التأكد من تفعيل Storage في Firebase وإعداد قواعد الأمان

### التواصل
للدعم الفني أو الاستفسارات، يرجى التواصل مع فريق التطوير.

## الترخيص
هذا المشروع مطور خصيصاً لشركة زيلا للإدارة العامة ومحمي بحقوق الطبع والنشر.

---

تم تطوير هذا النظام بعناية فائقة لتلبية احتياجات إدارة المشاريع الحديثة مع مراعاة الخصوصية الثقافية والتقنية للمنطقة العربية.