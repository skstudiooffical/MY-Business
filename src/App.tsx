import React, { useState, useEffect, useMemo } from 'react';
import { 
  BrowserRouter as Router, 
  Routes, 
  Route, 
  Navigate, 
  useNavigate, 
  Link, 
  useParams,
  useLocation
} from 'react-router-dom';
import { 
  collection, 
  addDoc, 
  updateDoc, 
  doc, 
  onSnapshot, 
  query, 
  orderBy, 
  where, 
  getDoc,
  setDoc,
  Timestamp,
  limit
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth } from './firebase';
import { 
  LayoutDashboard, 
  Users, 
  Hammer, 
  ShoppingCart, 
  Receipt, 
  Wallet, 
  BarChart3, 
  Plus, 
  Search, 
  ChevronRight, 
  ArrowLeft,
  Printer,
  Download,
  LogOut,
  Lock,
  Menu,
  X
} from 'lucide-react';
import { format, startOfMonth, endOfMonth, isSameDay, parseISO } from 'date-fns';
import { bn } from 'date-fns/locale';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { cn } from './lib/utils';

// --- Types ---
interface Customer {
  id: string;
  name: string;
  phone: string;
  createdAt: any;
}

interface Order {
  id: string;
  customerId: string;
  customerName?: string;
  workType: string;
  workQuantity?: string;
  totalAmount: number;
  advance: number;
  due: number;
  date: any;
}

interface Expense {
  id: string;
  type: string;
  amount: number;
  date: any;
}

interface WorkType {
  id: string;
  name: string;
}

// --- Components ---

const Button = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'outline' }>(
  ({ className, variant = 'primary', ...props }, ref) => {
    const variants = {
      primary: 'bg-blue-600 text-white hover:bg-blue-700',
      secondary: 'bg-purple-600 text-white hover:bg-purple-700',
      outline: 'border border-gray-300 bg-transparent hover:bg-gray-50 text-gray-700',
    };
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50',
          variants[variant],
          className
        )}
        {...props}
      />
    );
  }
);

const Card = ({ children, className, ...props }: { children: React.ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('bg-white rounded-xl shadow-sm border border-gray-100 p-4', className)} {...props}>
    {children}
  </div>
);

const FAB = ({ onClick, icon: Icon = Plus }: { onClick: () => void; icon?: any }) => (
  <button
    onClick={onClick}
    className="fixed bottom-6 right-6 w-14 h-14 bg-blue-600 text-white rounded-full shadow-lg flex items-center justify-center hover:bg-blue-700 transition-transform active:scale-95 z-50"
  >
    <Icon size={28} />
  </button>
);

// --- Auth ---

const AuthScreen = ({ onLogin }: { onLogin: (pass: string) => void }) => {
  const [password, setPassword] = useState('');
  const [isInitialized, setIsInitialized] = useState<boolean | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const configDoc = doc(db, 'config', 'app');
    const unsub = onSnapshot(configDoc, (s) => {
      if (s.exists()) {
        setIsInitialized(true);
      } else {
        setIsInitialized(false);
      }
    });
    return unsub;
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isInitialized) {
      // Set initial password
      await setDoc(doc(db, 'config', 'app'), { password, isInitialized: true });
      onLogin(password);
    } else {
      // Check password
      const s = await getDoc(doc(db, 'config', 'app'));
      if (s.data()?.password === password) {
        onLogin(password);
      } else {
        setError('ভুল পাসওয়ার্ড!');
      }
    }
  };

  if (isInitialized === null) return <div className="flex items-center justify-center h-screen">লোড হচ্ছে...</div>;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <Card className="w-full max-w-md p-8">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mb-4">
            <Lock size={32} />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">বিসমিল্লাহ সিএনসি হাউস</h1>
          <p className="text-gray-500 mt-2">
            {isInitialized ? 'লগইন করতে পাসওয়ার্ড দিন' : 'অ্যাপ সেটআপ করতে পাসওয়ার্ড দিন'}
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="password"
            placeholder="পাসওয়ার্ড"
            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 outline-none"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <Button type="submit" className="w-full py-3 text-lg">
            {isInitialized ? 'লগইন' : 'সেটআপ করুন'}
          </Button>
        </form>
      </Card>
    </div>
  );
};

// --- Layout ---

const BottomNav = () => {
  const location = useLocation();
  const [isOthersOpen, setIsOthersOpen] = useState(false);

  const mainItems = [
    { name: 'ড্যাশবোর্ড', path: '/', icon: LayoutDashboard },
    { name: 'কাস্টমার', path: '/customers', icon: Users },
    { name: 'খরচ', path: '/expenses', icon: Wallet },
    { name: 'রিপোর্ট', path: '/reports', icon: BarChart3 },
  ];

  const otherItems = [
    { name: 'কাজের ধরন', path: '/work-types', icon: Hammer },
    { name: 'ক্যাশ ফ্লো', path: '/cash-flow', icon: ShoppingCart },
  ];

  return (
    <>
      {isOthersOpen && (
        <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setIsOthersOpen(false)}>
          <div className="absolute bottom-20 right-4 bg-white rounded-2xl shadow-xl p-4 w-48 animate-in slide-in-from-bottom-4">
            <div className="space-y-2">
              {otherItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsOthersOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-xl transition-colors",
                    location.pathname === item.path ? "bg-blue-50 text-blue-600" : "hover:bg-gray-50 text-gray-600"
                  )}
                >
                  <item.icon size={20} />
                  <span className="font-medium">{item.name}</span>
                </Link>
              ))}
              <button 
                onClick={() => { localStorage.removeItem('app_pass'); window.location.reload(); }}
                className="flex items-center gap-3 px-4 py-3 w-full text-red-600 hover:bg-red-50 rounded-xl transition-colors"
              >
                <LogOut size={20} />
                <span className="font-medium">লগআউট</span>
              </button>
            </div>
          </div>
        </div>
      )}
      
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 h-18 px-2 flex items-center justify-around z-50 no-print">
        {mainItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={cn(
              "flex flex-col items-center justify-center gap-1 w-16 py-1 transition-colors",
              location.pathname === item.path ? "text-blue-600" : "text-gray-400"
            )}
          >
            <item.icon size={22} strokeWidth={location.pathname === item.path ? 2.5 : 2} />
            <span className="text-[10px] font-bold">{item.name}</span>
          </Link>
        ))}
        <button
          onClick={() => setIsOthersOpen(!isOthersOpen)}
          className={cn(
            "flex flex-col items-center justify-center gap-1 w-16 py-1 transition-colors",
            isOthersOpen ? "text-blue-600" : "text-gray-400"
          )}
        >
          <Menu size={22} strokeWidth={isOthersOpen ? 2.5 : 2} />
          <span className="text-[10px] font-bold">অন্যান্য</span>
        </button>
      </div>
    </>
  );
};

// --- Pages ---

const Dashboard = ({ customers, orders, expenses }: { customers: Customer[], orders: Order[], expenses: Expense[] }) => {
  const today = new Date();
  
  const todayOrders = orders.filter(o => isSameDay(o.date.toDate(), today));
  const todayIncome = todayOrders.reduce((sum, o) => sum + o.advance, 0);
  const todayExpenses = expenses.filter(e => isSameDay(e.date.toDate(), today)).reduce((sum, e) => sum + e.amount, 0);
  const totalDue = orders.reduce((sum, o) => sum + o.due, 0);

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col gap-1">
        <h2 className="text-3xl font-black text-gray-900">স্বাগতম!</h2>
        <p className="text-gray-500 font-medium">বিসমিল্লাহ সিএনসি হাউস - আজকের সারসংক্ষেপ</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-blue-600 to-blue-700 text-white border-0 shadow-blue-200 shadow-lg">
          <p className="text-blue-100 text-xs font-bold mb-1">আজকের আয়</p>
          <p className="text-2xl font-black">৳ {todayIncome.toLocaleString()}</p>
        </Card>
        <Card className="bg-gradient-to-br from-purple-600 to-purple-700 text-white border-0 shadow-purple-200 shadow-lg">
          <p className="text-purple-100 text-xs font-bold mb-1">আজকের খরচ</p>
          <p className="text-2xl font-black">৳ {todayExpenses.toLocaleString()}</p>
        </Card>
        <Card className="bg-white border-2 border-green-100">
          <p className="text-gray-400 text-xs font-bold mb-1">আজকের ব্যালেন্স</p>
          <p className="text-2xl font-black text-green-600">৳ {(todayIncome - todayExpenses).toLocaleString()}</p>
        </Card>
        <Card className="bg-white border-2 border-red-100">
          <p className="text-gray-400 text-xs font-bold mb-1">মোট বকেয়া</p>
          <p className="text-2xl font-black text-red-600">৳ {totalDue.toLocaleString()}</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-xl flex items-center gap-2">
              <Users size={22} className="text-blue-600" />
              নতুন কাস্টমার
            </h3>
            <Link to="/customers" className="text-blue-600 text-sm font-bold">সব দেখুন</Link>
          </div>
          <div className="space-y-3">
            {customers.slice(0, 4).map(c => (
              <Link key={c.id} to={`/customers/${c.id}`} className="block">
                <Card className="flex items-center justify-between p-4 hover:bg-blue-50/50 transition-colors border-gray-50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold">
                      {c.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-bold text-gray-900">{c.name}</p>
                      <p className="text-xs text-gray-500">{c.phone}</p>
                    </div>
                  </div>
                  <ChevronRight size={18} className="text-gray-300" />
                </Card>
              </Link>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-xl flex items-center gap-2">
              <ShoppingCart size={22} className="text-purple-600" />
              সাম্প্রতিক অর্ডার
            </h3>
          </div>
          <div className="space-y-3">
            {orders.slice(0, 4).map(o => (
              <Card key={o.id} className="flex items-center justify-between p-4 border-gray-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center text-purple-600 font-bold">
                    <Hammer size={20} />
                  </div>
                  <div>
                    <p className="font-bold text-gray-900">{o.workType}</p>
                    <p className="text-xs text-gray-500">{o.customerName}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-black text-gray-900">৳ {o.totalAmount}</p>
                  <p className="text-[10px] font-bold text-red-500">বকেয়া: ৳ {o.due}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const CustomerList = ({ customers, orders }: { customers: Customer[], orders: Order[] }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');

  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    c.phone.includes(searchTerm)
  );

  const getCustomerStats = (customerId: string) => {
    const customerOrders = orders.filter(o => o.customerId === customerId);
    return {
      count: customerOrders.length,
      total: customerOrders.reduce((sum, o) => sum + o.totalAmount, 0),
      due: customerOrders.reduce((sum, o) => sum + o.due, 0)
    };
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await addDoc(collection(db, 'customers'), {
      name: newName,
      phone: newPhone,
      createdAt: Timestamp.now()
    });
    setNewName('');
    setNewPhone('');
    setShowAddModal(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">কাস্টমার লিস্ট</h2>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
        <input
          type="text"
          placeholder="নাম বা ফোন দিয়ে খুঁজুন..."
          className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-24">
        {filteredCustomers.map(c => {
          const stats = getCustomerStats(c.id);
          return (
            <Link key={c.id} to={`/customers/${c.id}`} className="block">
              <Card className="hover:border-blue-200 transition-all active:scale-[0.98]">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-bold text-lg text-gray-900">{c.name}</h3>
                    <p className="text-sm text-gray-500">{c.phone}</p>
                  </div>
                  <div className="bg-blue-50 text-blue-600 px-2 py-1 rounded text-xs font-bold">
                    {stats.count} অর্ডার
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-gray-50 pt-4 mt-2">
                  <div>
                    <p className="text-[10px] text-gray-400 uppercase font-bold">মোট কাজ</p>
                    <p className="font-black text-gray-900">৳ {stats.total}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-gray-400 uppercase font-bold">মোট বকেয়া</p>
                    <p className="font-black text-red-500">৳ {stats.due}</p>
                  </div>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      <FAB onClick={() => setShowAddModal(true)} />

      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60]">
          <Card className="w-full max-w-md">
            <h3 className="text-xl font-bold mb-6">নতুন কাস্টমার যোগ করুন</h3>
            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">নাম</label>
                <input
                  type="text"
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 outline-none focus:ring-2 focus:ring-blue-500"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">ফোন নাম্বার</label>
                <input
                  type="tel"
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 outline-none focus:ring-2 focus:ring-blue-500"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  required
                />
              </div>
              <div className="flex gap-3 pt-4">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setShowAddModal(false)}>বাতিল</Button>
                <Button type="submit" className="flex-1">সংরক্ষণ করুন</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
};

const CustomerDetails = ({ orders, workTypes }: { orders: Order[], workTypes: WorkType[] }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [showOrderModal, setShowOrderModal] = useState(false);
  
  const [workType, setWorkType] = useState('');
  const [workQuantity, setWorkQuantity] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [advance, setAdvance] = useState('');
  const [makeInvoice, setMakeInvoice] = useState(false);

  const customerOrders = orders.filter(o => o.customerId === id);

  useEffect(() => {
    if (id) {
      getDoc(doc(db, 'customers', id)).then(s => {
        if (s.exists()) setCustomer({ id: s.id, ...s.data() } as Customer);
      });
    }
  }, [id]);

  const handleAddOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;

    const total = parseFloat(totalAmount);
    const adv = parseFloat(advance);
    const due = total - adv;

    const orderData = {
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      workType,
      workQuantity,
      totalAmount: total,
      advance: adv,
      due,
      date: Timestamp.now()
    };

    const docRef = await addDoc(collection(db, 'orders'), orderData);
    
    if (makeInvoice) {
      navigate(`/invoice/${docRef.id}`);
    } else {
      setShowOrderModal(false);
      setWorkType('');
      setWorkQuantity('');
      setTotalAmount('');
      setAdvance('');
    }
  };

  if (!customer) return <div>লোড হচ্ছে...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-gray-100 rounded-full">
          <ArrowLeft size={24} />
        </button>
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{customer.name}</h2>
          <p className="text-gray-500">{customer.phone}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card className="bg-blue-50 border-blue-100">
          <p className="text-xs text-blue-600 font-bold uppercase">মোট অর্ডার</p>
          <p className="text-2xl font-bold">{customerOrders.length}</p>
        </Card>
        <Card className="bg-red-50 border-red-100">
          <p className="text-xs text-red-600 font-bold uppercase">মোট বকেয়া</p>
          <p className="text-2xl font-bold text-red-600">৳ {customerOrders.reduce((sum, o) => sum + o.due, 0)}</p>
        </Card>
      </div>

      <h3 className="font-bold text-lg mt-8">অর্ডারের তালিকা</h3>
      <div className="space-y-4">
        {customerOrders.map(o => (
          <Card key={o.id} className="flex justify-between items-center">
            <div>
              <p className="font-bold text-lg">{o.workType}</p>
              <p className="text-sm text-gray-500">{format(o.date.toDate(), 'dd MMMM, yyyy', { locale: bn })}</p>
            </div>
            <div className="text-right">
              <p className="font-bold">৳ {o.totalAmount}</p>
              <p className="text-xs text-red-500 font-bold">বকেয়া: ৳ {o.due}</p>
              <Link to={`/invoice/${o.id}`} className="text-blue-600 text-xs flex items-center gap-1 mt-1 justify-end">
                <Receipt size={14} /> ইনভয়েস
              </Link>
            </div>
          </Card>
        ))}
      </div>

      <FAB onClick={() => setShowOrderModal(true)} />

      {showOrderModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60]">
          <Card className="w-full max-w-md">
            <h3 className="text-xl font-bold mb-6">নতুন অর্ডার</h3>
            <form onSubmit={handleAddOrder} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">কাজের ধরন</label>
                <select
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 outline-none focus:ring-2 focus:ring-blue-500"
                  value={workType}
                  onChange={(e) => setWorkType(e.target.value)}
                  required
                >
                  <option value="">নির্বাচন করুন</option>
                  {workTypes.map(wt => <option key={wt.id} value={wt.name}>{wt.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">কাজের পরিমাণ</label>
                <input
                  type="text"
                  placeholder="যেমন: ৫টি, ১০ ফুট"
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 outline-none focus:ring-2 focus:ring-blue-500"
                  value={workQuantity}
                  onChange={(e) => setWorkQuantity(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">মোট দাম</label>
                <input
                  type="number"
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 outline-none focus:ring-2 focus:ring-blue-500"
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">অগ্রিম</label>
                <input
                  type="number"
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 outline-none focus:ring-2 focus:ring-blue-500"
                  value={advance}
                  onChange={(e) => setAdvance(e.target.value)}
                  required
                />
              </div>
              <div className="flex items-center gap-2 py-2">
                <input
                  type="checkbox"
                  id="invoice"
                  checked={makeInvoice}
                  onChange={(e) => setMakeInvoice(e.target.checked)}
                  className="w-4 h-4 text-blue-600"
                />
                <label htmlFor="invoice" className="text-sm font-medium text-gray-700">ইনভয়েস তৈরি করো</label>
              </div>
              <div className="flex gap-3 pt-4">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setShowOrderModal(false)}>বাতিল</Button>
                <Button type="submit" className="flex-1">অর্ডার নিশ্চিত করুন</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
};

const WorkTypes = ({ workTypes }: { workTypes: WorkType[] }) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await addDoc(collection(db, 'workTypes'), { name: newName });
    setNewName('');
    setShowAddModal(false);
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">কাজের ধরন</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {workTypes.map(wt => (
          <Card key={wt.id} className="flex items-center justify-between">
            <span className="font-medium text-lg">{wt.name}</span>
          </Card>
        ))}
      </div>
      <FAB onClick={() => setShowAddModal(true)} />

      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60]">
          <Card className="w-full max-w-md">
            <h3 className="text-xl font-bold mb-6">নতুন কাজের ধরন</h3>
            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">নাম (যেমন: খাট, আলমারি)</label>
                <input
                  type="text"
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 outline-none focus:ring-2 focus:ring-blue-500"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                />
              </div>
              <div className="flex gap-3 pt-4">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setShowAddModal(false)}>বাতিল</Button>
                <Button type="submit" className="flex-1">সংরক্ষণ করুন</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
};

const Expenses = ({ expenses }: { expenses: Expense[] }) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [type, setType] = useState('');
  const [amount, setAmount] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await addDoc(collection(db, 'expenses'), {
      type,
      amount: parseFloat(amount),
      date: Timestamp.now()
    });
    setType('');
    setAmount('');
    setShowAddModal(false);
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">খরচ</h2>
      <div className="space-y-4">
        {expenses.map(e => (
          <Card key={e.id} className="flex justify-between items-center">
            <div>
              <p className="font-bold text-lg">{e.type}</p>
              <p className="text-sm text-gray-500">{format(e.date.toDate(), 'dd MMMM, yyyy', { locale: bn })}</p>
            </div>
            <p className="font-bold text-red-500">৳ {e.amount}</p>
          </Card>
        ))}
      </div>
      <FAB onClick={() => setShowAddModal(true)} />

      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60]">
          <Card className="w-full max-w-md">
            <h3 className="text-xl font-bold mb-6">নতুন খরচ</h3>
            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">খরচের ধরন</label>
                <input
                  type="text"
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 outline-none focus:ring-2 focus:ring-blue-500"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">পরিমাণ</label>
                <input
                  type="number"
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 outline-none focus:ring-2 focus:ring-blue-500"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
              <div className="flex gap-3 pt-4">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setShowAddModal(false)}>বাতিল</Button>
                <Button type="submit" className="flex-1">সংরক্ষণ করুন</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
};

const CashFlow = ({ orders, expenses }: { orders: Order[], expenses: Expense[] }) => {
  const today = new Date();
  const todayOrders = orders.filter(o => isSameDay(o.date.toDate(), today));
  const todayExpenses = expenses.filter(e => isSameDay(e.date.toDate(), today));

  const income = todayOrders.reduce((sum, o) => sum + o.advance, 0);
  const expense = todayExpenses.reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">ক্যাশ ফ্লো (আজ)</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-green-50 border-green-100">
          <p className="text-xs text-green-600 font-bold uppercase">আজকের আয়</p>
          <p className="text-2xl font-bold text-green-600">৳ {income}</p>
        </Card>
        <Card className="bg-red-50 border-red-100">
          <p className="text-xs text-red-600 font-bold uppercase">আজকের খরচ</p>
          <p className="text-2xl font-bold text-red-600">৳ {expense}</p>
        </Card>
        <Card className="bg-blue-50 border-blue-100">
          <p className="text-xs text-blue-600 font-bold uppercase">আজকের ব্যালেন্স</p>
          <p className="text-2xl font-bold text-blue-600">৳ {income - expense}</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h3 className="font-bold mb-4">আয়ের তালিকা (আজ)</h3>
          <div className="space-y-3">
            {todayOrders.map(o => (
              <div key={o.id} className="flex justify-between p-3 bg-gray-50 rounded-lg">
                <span>{o.customerName} - {o.workType}</span>
                <span className="font-bold text-green-600">৳ {o.advance}</span>
              </div>
            ))}
            {todayOrders.length === 0 && <p className="text-gray-400 text-center py-4">কোন আয় নেই</p>}
          </div>
        </Card>
        <Card>
          <h3 className="font-bold mb-4">খরচের তালিকা (আজ)</h3>
          <div className="space-y-3">
            {todayExpenses.map(e => (
              <div key={e.id} className="flex justify-between p-3 bg-gray-50 rounded-lg">
                <span>{e.type}</span>
                <span className="font-bold text-red-600">৳ {e.amount}</span>
              </div>
            ))}
            {todayExpenses.length === 0 && <p className="text-gray-400 text-center py-4">কোন খরচ নেই</p>}
          </div>
        </Card>
      </div>
    </div>
  );
};

const Reports = ({ orders, expenses }: { orders: Order[], expenses: Expense[] }) => {
  const [month, setMonth] = useState(new Date().getMonth());
  const [year, setYear] = useState(new Date().getFullYear());

  const filteredOrders = orders.filter(o => {
    const d = o.date.toDate();
    return d.getMonth() === month && d.getFullYear() === year;
  });

  const filteredExpenses = expenses.filter(e => {
    const d = e.date.toDate();
    return d.getMonth() === month && d.getFullYear() === year;
  });

  const totalIncome = filteredOrders.reduce((sum, o) => sum + o.advance, 0);
  const totalExpense = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
  const profit = totalIncome - totalExpense;

  const downloadPDF = () => {
    try {
      const doc = new jsPDF();
      doc.setFontSize(20);
      doc.text('Bismillah CNC House - Report', 105, 20, { align: 'center' });
      doc.setFontSize(12);
      doc.text(`Month: ${month + 1}, Year: ${year}`, 20, 35);
      
      const data = [
        ['Total Income', `Tk ${totalIncome}`],
        ['Total Expense', `Tk ${totalExpense}`],
        ['Profit / Loss', `Tk ${profit}`]
      ];

      (doc as any).autoTable({
        startY: 45,
        head: [['Description', 'Amount']],
        body: data,
      });

      const blob = doc.output('blob');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `report-${month + 1}-${year}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("PDF Download Error:", error);
      alert("PDF ডাউনলোড করতে সমস্যা হয়েছে। ইংরেজি টেক্সট ব্যবহার করে চেষ্টা করুন।");
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">রিপোর্ট</h2>
      <Card className="flex flex-wrap gap-4 items-end">
        <div className="flex-1 min-w-[150px]">
          <label className="block text-sm font-medium text-gray-700 mb-1">মাস</label>
          <select 
            className="w-full px-4 py-2 rounded-lg border border-gray-300 outline-none"
            value={month}
            onChange={(e) => setMonth(parseInt(e.target.value))}
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <option key={i} value={i}>{format(new Date(2024, i), 'MMMM', { locale: bn })}</option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[150px]">
          <label className="block text-sm font-medium text-gray-700 mb-1">বছর</label>
          <select 
            className="w-full px-4 py-2 rounded-lg border border-gray-300 outline-none"
            value={year}
            onChange={(e) => setYear(parseInt(e.target.value))}
          >
            {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <Button onClick={downloadPDF} className="flex gap-2">
          <Download size={18} /> PDF ডাউনলোড
        </Button>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="text-center py-8">
          <p className="text-gray-500 text-sm mb-1">মোট আয়</p>
          <p className="text-3xl font-bold text-blue-600">৳ {totalIncome}</p>
        </Card>
        <Card className="text-center py-8">
          <p className="text-gray-500 text-sm mb-1">মোট খরচ</p>
          <p className="text-3xl font-bold text-purple-600">৳ {totalExpense}</p>
        </Card>
        <Card className="text-center py-8">
          <p className="text-gray-500 text-sm mb-1">লাভ / লস</p>
          <p className={cn("text-3xl font-bold", profit >= 0 ? "text-green-600" : "text-red-600")}>
            ৳ {profit}
          </p>
        </Card>
      </div>
    </div>
  );
};

const Invoice = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState<any>(null);

  useEffect(() => {
    if (id) {
      getDoc(doc(db, 'orders', id)).then(s => {
        if (s.exists()) setOrder({ id: s.id, ...s.data() });
      });
    }
  }, [id]);

  const printInvoice = () => window.print();

  const downloadPDF = () => {
    try {
      const doc = new jsPDF();
      doc.setFontSize(22);
      doc.text('Bismillah CNC House', 105, 20, { align: 'center' });
      doc.setFontSize(12);
      doc.text('Invoice', 105, 30, { align: 'center' });
      
      doc.text(`Customer: ${order.customerName}`, 20, 50);
      doc.text(`Phone: ${order.customerPhone}`, 20, 60);
      doc.text(`Date: ${format(order.date.toDate(), 'dd/MM/yyyy')}`, 150, 50);

      const data = [
        ['Work Type', order.workType],
        ['Quantity', order.workQuantity || '-'],
        ['Total Amount', `Tk ${order.totalAmount}`],
        ['Advance', `Tk ${order.advance}`],
        ['Due', `Tk ${order.due}`]
      ];

      (doc as any).autoTable({
        startY: 70,
        head: [['Description', 'Amount']],
        body: data,
      });

      const blob = doc.output('blob');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `invoice-${order.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("PDF Download Error:", error);
      alert("PDF ডাউনলোড করতে সমস্যা হয়েছে। ইংরেজি টেক্সট ব্যবহার করে চেষ্টা করুন।");
    }
  };

  if (!order) return <div>লোড হচ্ছে...</div>;

  return (
    <div className="max-w-2xl mx-auto space-y-6 py-8 px-4">
      <div className="flex justify-between items-center no-print">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-600">
          <ArrowLeft size={20} /> ফিরে যান
        </button>
        <div className="flex gap-2">
          <Button variant="outline" onClick={printInvoice} className="gap-2">
            <Printer size={18} /> প্রিন্ট
          </Button>
          <Button onClick={downloadPDF} className="gap-2">
            <Download size={18} /> ডাউনলোড
          </Button>
        </div>
      </div>

      <Card className="p-8 border-2 border-gray-100 print:border-0 print:shadow-none">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-blue-600 mb-2">বিসমিল্লাহ সিএনসি হাউস</h1>
          <p className="text-gray-500">আধুনিক আসবাবপত্র এবং সিএনসি ডিজাইন</p>
        </div>

        <div className="flex justify-between mb-8">
          <div>
            <p className="text-xs text-gray-400 uppercase font-bold">কাস্টমার</p>
            <p className="font-bold text-lg">{order.customerName}</p>
            <p className="text-gray-500">{order.customerPhone}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-400 uppercase font-bold">তারিখ</p>
            <p className="font-bold">{format(order.date.toDate(), 'dd MMMM, yyyy', { locale: bn })}</p>
          </div>
        </div>

        <div className="border-t border-b border-gray-100 py-6 my-6 space-y-4">
          <div className="flex justify-between">
            <span className="text-gray-600">কাজের ধরন</span>
            <span className="font-bold">{order.workType}</span>
          </div>
          {order.workQuantity && (
            <div className="flex justify-between">
              <span className="text-gray-600">কাজের পরিমাণ</span>
              <span className="font-bold">{order.workQuantity}</span>
            </div>
          )}
          <div className="flex justify-between text-xl pt-4 border-t border-gray-50">
            <span className="font-bold">মোট দাম</span>
            <span className="font-bold">৳ {order.totalAmount}</span>
          </div>
          <div className="flex justify-between text-green-600">
            <span>অগ্রিম</span>
            <span className="font-bold">৳ {order.advance}</span>
          </div>
          <div className="flex justify-between text-red-600 font-bold text-2xl pt-4 border-t-2 border-gray-100">
            <span>বকেয়া</span>
            <span>৳ {order.due}</span>
          </div>
        </div>

        <div className="text-center mt-12 text-gray-400 text-sm">
          ধন্যবাদ, আবার আসবেন!
        </div>
      </Card>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [workTypes, setWorkTypes] = useState<WorkType[]>([]);

  useEffect(() => {
    const savedPass = localStorage.getItem('app_pass');
    if (savedPass) {
      getDoc(doc(db, 'config', 'app')).then(s => {
        if (s.exists() && s.data()?.password === savedPass) {
          setIsLoggedIn(true);
        }
      });
    }
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;

    // Real-time listeners
    const unsubCustomers = onSnapshot(query(collection(db, 'customers'), orderBy('createdAt', 'desc')), (s) => {
      setCustomers(s.docs.map(d => ({ id: d.id, ...d.data() } as Customer)));
    });
    const unsubOrders = onSnapshot(query(collection(db, 'orders'), orderBy('date', 'desc')), (s) => {
      setOrders(s.docs.map(d => ({ id: d.id, ...d.data() } as Order)));
    });
    const unsubExpenses = onSnapshot(query(collection(db, 'expenses'), orderBy('date', 'desc')), (s) => {
      setExpenses(s.docs.map(d => ({ id: d.id, ...d.data() } as Expense)));
    });
    const unsubWorkTypes = onSnapshot(collection(db, 'workTypes'), (s) => {
      setWorkTypes(s.docs.map(d => ({ id: d.id, ...d.data() } as WorkType)));
    });

    return () => {
      unsubCustomers();
      unsubOrders();
      unsubExpenses();
      unsubWorkTypes();
    };
  }, [isLoggedIn]);

  const handleLogin = (pass: string) => {
    localStorage.setItem('app_pass', pass);
    setIsLoggedIn(true);
  };

  if (!isLoggedIn) return <AuthScreen onLogin={handleLogin} />;

  return (
    <Router>
      <div className="min-h-screen bg-gray-50 pb-20">
        <div className="lg:hidden">
          <header className="bg-white border-b border-gray-100 h-16 flex items-center px-6 sticky top-0 z-30">
            <h1 className="text-lg font-black text-blue-600">বিসমিল্লাহ সিএনসি হাউস</h1>
          </header>
        </div>
        
        <div className="max-w-7xl mx-auto">
          <main className="p-4 md:p-8">
            <Routes>
              <Route path="/" element={<Dashboard customers={customers} orders={orders} expenses={expenses} />} />
              <Route path="/customers" element={<CustomerList customers={customers} orders={orders} />} />
              <Route path="/customers/:id" element={<CustomerDetails orders={orders} workTypes={workTypes} />} />
              <Route path="/work-types" element={<WorkTypes workTypes={workTypes} />} />
              <Route path="/expenses" element={<Expenses expenses={expenses} />} />
              <Route path="/cash-flow" element={<CashFlow orders={orders} expenses={expenses} />} />
              <Route path="/reports" element={<Reports orders={orders} expenses={expenses} />} />
              <Route path="/invoice/:id" element={<Invoice />} />
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </main>
        </div>

        <BottomNav />
      </div>
    </Router>
  );
}
