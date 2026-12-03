import { useCallback, useEffect, useState } from "react";
import {
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { LogOut, Menu, ShieldAlert, X } from "lucide-react";
import goldenLoomEmblem from "./assets/golden-loom-emblem.png";
import LoginPage from "./components/LoginPage.jsx";
import Footer from "./components/Footer.jsx";
import DashboardOverview from "./components/DashboardOverview.jsx";
import PreorderReminders from "./components/PreorderReminders.jsx";
import DashboardAnalytics from "./components/DashboardAnalytics.jsx";
import {
  getOrders,
  checkCurrentSession,
  getOrderChangeRequests,
  getPendingDeposits,
  getRefundPendingPayments,
} from "./services/api.js";
import RecentOrders from "./components/RecentOrders.jsx";
import LowStockVariants from "./components/LowStockVariants.jsx";
import OrdersPage from "./components/OrdersPage.jsx";
import OrderDetailsPage from "./components/OrderDetailsPage.jsx";
import OrderStatusHistoryPage from "./components/OrderStatusHistoryPage.jsx";
import PaymentsPage from "./components/PaymentsPage.jsx";
import PaymentDetailsPage from "./components/PaymentDetailsPage.jsx";
import ProductsPage from "./components/ProductsPage.jsx";
import InventoryPage from "./components/InventoryPage.jsx";
import ProductCreatePage from "./components/ProductCreatePage.jsx";
import ProductVariantCreatePage from "./components/ProductVariantCreatePage.jsx";
import ProductImageUploadPage from "./components/ProductImageUploadPage.jsx";
import ProductEditPage from "./components/ProductEditPage.jsx";
import CategoriesPage from "./components/CategoriesPage.jsx";
import CategoryEditPage from "./components/CategoryEditPage.jsx";
import CustomersPage from "./components/CustomersPage.jsx";
import CustomerOrderHistoryPage from "./components/CustomerOrderHistoryPage.jsx";
import FeedbacksPage from "./components/FeedbacksPage.jsx";
import FeedbackDetailPage from "./components/FeedbackDetailPage.jsx";
import OrderChangeRequestsPage from "./components/OrderChangeRequestsPage.jsx";
import OrderChangeRequestDetailPage from "./components/OrderChangeRequestDetailPage.jsx";
import SettingsPage from "./components/SettingsPage.jsx";
import StaffManagementPage from "./components/StaffManagementPage.jsx";
import StaffProfilePage from "./components/StaffProfilePage.jsx";
import StaffRecoveryPage from "./components/StaffRecoveryPage.jsx";

const menuItems = [
  { label: "Dashboard", to: "/" },
  { label: "Orders", to: "/orders" },
  {
    label: "Requests",
    to: "/order-change-requests",
  },
  { label: "Payments", to: "/payments" },
  { label: "Products", to: "/products" },
  { label: "Categories", to: "/categories" },
  { label: "Customers", to: "/customers", adminOnly: true },
  { label: "Staff", to: "/staff", adminOnly: true },
  { label: "Feedback", to: "/feedback" },
  { label: "Inventory", to: "/inventory" },
  { label: "Settings", to: "/settings", adminOnly: true },
];

const loadSavedSession = () => {
  const savedSession = localStorage.getItem("glmAdminSession");

  if (!savedSession) {
    return null;
  }

  try {
    return JSON.parse(savedSession);
  } catch {
    localStorage.removeItem("glmAdminSession");
    return null;
  }
};

const pageTitles = {
  "/": "Admin Dashboard",
  "/orders": "Orders",
  "/order-change-requests": "Requests",
  "/payments": "Payments",
  "/products": "Products",
  "/categories": "Categories",
  "/customers": "Customers",
  "/staff": "Staff management",
  "/profile": "My profile",

  "/feedback": "Feedback",
  "/inventory": "Inventory",
  "/products/new": "Add product",
  "/products/variants/new": "Add variant",
  "/products/images/new": "Upload product image",
  "/settings": "Settings",
};

function DashboardPage({ token }) {
  return (
    <>
      <div className="mb-8">
        <p className="text-sm font-semibold text-amber-700">
          BUSINESS OVERVIEW
        </p>
        <h3 className="mt-1 text-3xl font-bold tracking-tight">
          Today’s overview
        </h3>
        <p className="mt-2 text-slate-600">
          Monitor orders, deposits, stock, and customer feedback in one place.
        </p>
      </div>

      <DashboardOverview token={token} />
      <PreorderReminders token={token} />
      <DashboardAnalytics token={token} />
      <RecentOrders token={token} />
      <LowStockVariants token={token} />
    </>
  );
}

function PlaceholderPage({ title }) {
  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      <h3 className="text-2xl font-bold">{title}</h3>
      <p className="mt-2 text-slate-600">This section will be built next.</p>
    </div>
  );
}

function App() {
  const [session, setSession] = useState(loadSavedSession);
  const [pendingOrderCount, setPendingOrderCount] = useState(0);
  const [pendingPaymentCount, setPendingPaymentCount] = useState(0);
  const [pendingRequestCount, setPendingRequestCount] = useState(0);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [sessionMessage, setSessionMessage] = useState("");

  useEffect(() => {
    const handleSessionExpired = (event) => {
      if (event.detail?.token !== session?.token) return;
      const saved = loadSavedSession();
      if (saved?.token === session.token) localStorage.removeItem("glmAdminSession");
      setSession(null);
      setSessionMessage(
        "Your session expired for security. Please sign in again.",
      );
      setIsMobileMenuOpen(false);
    };

    window.addEventListener("glm-session-expired", handleSessionExpired);

    return () => {
      window.removeEventListener("glm-session-expired", handleSessionExpired);
    };
  }, [session?.token]);

  const loadPendingOrderCount = useCallback(async () => {
    if (!session?.token) {
      setPendingOrderCount(0);
      return;
    }

    try {
      const orders = await getOrders(session.token);

      const pendingCount = orders.filter(
        (order) => order.status === "pending",
      ).length;

      setPendingOrderCount(pendingCount);
    } catch {
      setPendingOrderCount(0);
    }
  }, [session?.token]);

  const loadPendingPaymentCount = useCallback(async () => {
    if (!session?.token) {
      setPendingPaymentCount(0);
      return;
    }

    try {
      const [pendingDeposits, pendingRefunds] = await Promise.all([
        getPendingDeposits(session.token),
        getRefundPendingPayments(session.token),
      ]);

      setPendingPaymentCount(pendingDeposits.length + pendingRefunds.length);
    } catch {
      setPendingPaymentCount(0);
    }
  }, [session?.token]);

  const loadPendingRequestCount = useCallback(async () => {
    if (!session?.token) {
      setPendingRequestCount(0);
      return;
    }

    try {
      const requests = await getOrderChangeRequests(session.token);

      const count = requests.filter(
        (request) => request.status === "pending",
      ).length;

      setPendingRequestCount(count);
    } catch {
      setPendingRequestCount(0);
    }
  }, [session?.token]);

  useEffect(() => {
    loadPendingOrderCount();
  }, [loadPendingOrderCount]);

  useEffect(() => {
    loadPendingPaymentCount();
  }, [loadPendingPaymentCount]);

  useEffect(() => {
    loadPendingRequestCount();
    if (!session?.token) return undefined;

    const intervalId = window.setInterval(loadPendingRequestCount, 60_000);
    return () => window.clearInterval(intervalId);
  }, [loadPendingRequestCount, session?.token]);

  useEffect(() => {
    if (!session?.token) return undefined;
    const timer = window.setInterval(() => { checkCurrentSession(session.token).catch(() => {}); }, 30000);
    return () => window.clearInterval(timer);
  }, [session?.token]);

  const navigate = useNavigate();
  const location = useLocation();
  const pageTitle = location.pathname.endsWith("/history")
    ? "Order status history"
    : location.pathname.startsWith("/orders/")
      ? "Order details"
      : location.pathname.startsWith("/payments/")
        ? "Payment details"
        : location.pathname.startsWith("/customers/")
          ? "Customer order history"
          : location.pathname.startsWith("/feedback/")
            ? "Feedback details"
            : location.pathname.startsWith("/order-change-requests/")
              ? "Request details"
              : pageTitles[location.pathname] || "Admin Dashboard";

  const handleLogin = (loginData) => {
    const nextSession = {
      user: loginData.user,
      token: loginData.token,
    };

    localStorage.setItem("glmAdminSession", JSON.stringify(nextSession));
    setSessionMessage("");
    setSession(nextSession);
  };

  const handleLogout = () => {
    if (loadSavedSession()?.token === session?.token) localStorage.removeItem("glmAdminSession");
    setSessionMessage("");
    setIsMobileMenuOpen(false);

    navigate("/", {
      replace: true,
      state: null,
    });

    setSession(null);
  };

  if (["/forgot-password", "/reset-password", "/verify-email"].includes(location.pathname)) {
    return <StaffRecoveryPage mode={location.pathname === "/forgot-password" ? "forgot" : location.pathname === "/reset-password" ? "reset" : "verify"} />;
  }

  if (!session) {
    return <LoginPage onLogin={handleLogin} sessionMessage={sessionMessage} />;
  }

  return (
    <div className="h-screen overflow-hidden bg-stone-100 text-slate-900 md:flex">
      {isMobileMenuOpen && (
        <button
          aria-label="Close navigation menu"
          className="fixed inset-0 z-40 bg-slate-950/40 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
          type="button"
        />
      )}
      <aside
        className={`overflow-hidden p-0 fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col bg-emerald-950 text-white shadow-2xl transition-transform duration-200 md:static md:h-full md:translate-x-0 md:shadow-none ${
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        id="main-navigation"
      >
        <div className="flex h-25 shrink-0 items-center justify-center border-b border-emerald-800">
          <div className="flex h-22 w-22 items-center justify-center rounded-full bg-emerald-100 p-1.5 shadow-sm">
            <img
              alt="Golden Loom Myanmar"
              className="h-full w-full object-contain"
              src={goldenLoomEmblem}
            />
          </div>
        </div>

        <div className="dashboard-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto p-5">
          <nav className="mt-8 space-y-1">
            {menuItems
              .filter(
                (item) => !item.adminOnly || session.user.role === "admin",
              )
              .map((item) => (
                <NavLink
                  className={({ isActive }) =>
                    `flex w-full items-center justify-between rounded-lg px-4 py-2.5 text-left text-sm font-medium transition ${
                      isActive
                        ? "bg-amber-300 text-emerald-950"
                        : "text-emerald-100 hover:bg-emerald-900"
                    }`
                  }
                  onClick={() => setIsMobileMenuOpen(false)}
                  end={item.to === "/"}
                  key={item.to}
                  to={item.to}
                >
                  <span>{item.label}</span>

                  {item.to === "/orders" && pendingOrderCount > 0 && (
                    <span
                      className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-xs font-bold text-emerald-950 shadow-sm"
                      title={`${pendingOrderCount} pending order${
                        pendingOrderCount === 1 ? "" : "s"
                      } need confirmation`}
                    >
                      {pendingOrderCount > 9 ? "9+" : pendingOrderCount}
                    </span>
                  )}

                  {item.to === "/order-change-requests" &&
                    pendingRequestCount > 0 && (
                      <span
                        className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-xs font-bold text-emerald-900"
                        title={`${pendingRequestCount} request${
                          pendingRequestCount === 1 ? "" : "s"
                        } need attention`}
                      >
                        {pendingRequestCount > 9 ? "9+" : pendingRequestCount}
                      </span>
                    )}

                  {item.to === "/payments" && pendingPaymentCount > 0 && (
                    <span
                      className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-xs font-bold text-emerald-950 shadow-sm"
                      title={`${pendingPaymentCount} payment task${
                        pendingPaymentCount === 1 ? "" : "s"
                      } need attention`}
                    >
                      {pendingPaymentCount > 9 ? "9+" : pendingPaymentCount}
                    </span>
                  )}
                </NavLink>
              ))}
          </nav>
        </div>
        <div className="flex h-12 shrink-0 items-center justify-center border-t border-emerald-800 px-3 text-center text-[11px] text-emerald-200">
          <p className="whitespace-nowrap">
            Myanmar-made sweaters · Dubai delivery
          </p>
        </div>
      </aside>

      <main className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-25 shrink-0 items-center justify-between border-b border-stone-200 bg-white px-4 sm:px-6 md:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <button
              aria-controls="main-navigation"
              aria-expanded={isMobileMenuOpen}
              aria-label={
                isMobileMenuOpen
                  ? "Close navigation menu"
                  : "Open navigation menu"
              }
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-stone-200 text-emerald-900 hover:bg-emerald-50 md:hidden"
              onClick={() => setIsMobileMenuOpen((isOpen) => !isOpen)}
              type="button"
            >
              {isMobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>

            <div>
              <div>
                <p className="hidden text-sm text-slate-500 sm:block">
                  Welcome back, {session.user.full_name}
                </p>
                <h2 className="text-xl font-bold">{pageTitle}</h2>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <NavLink to="/profile" aria-label="View my profile" title="My profile" className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-950 text-sm font-bold text-white hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
              {session.user.role?.slice(0, 1).toUpperCase()}
            </NavLink>

            <button
              aria-label="Sign out"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-emerald-800 hover:bg-emerald-50 sm:h-auto sm:w-auto sm:rounded-none sm:p-0 sm:font-semibold"
              onClick={handleLogout}
              title="Sign out"
              type="button"
            >
              <LogOut className="sm:hidden" size={20} />

              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        <section className="dashboard-scrollbar min-h-0 flex-1 overflow-y-auto">
          <div className="p-6 pt-10 md:p-10">
            {location.pathname === "/" && location.state?.accessNotice && (
              <div
                className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
                role="status"
              >
                <ShieldAlert
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                  size={19}
                />

                <p>
                  <span className="font-semibold">Access restricted. </span>
                  {location.state.accessNotice}
                </p>
              </div>
            )}

            <Routes>
              <Route
                path="/"
                element={<DashboardPage token={session.token} />}
              />

              <Route
                path="/orders"
                element={
                  <OrdersPage
                    currentUser={session.user}
                    onPendingOrderCountChange={setPendingOrderCount}
                    token={session.token}
                  />
                }
              />

              <Route
                path="/orders/:orderId/history"
                element={<OrderStatusHistoryPage token={session.token} />}
              />

              <Route
                path="/orders/:orderId"
                element={
                  <OrderDetailsPage
                    currentUser={session.user}
                    onPendingOrdersChanged={loadPendingOrderCount}
                    token={session.token}
                  />
                }
              />

              <Route
                path="/order-change-requests"
                element={
                  <OrderChangeRequestsPage
                    token={session.token}
                    onRequestTasksChanged={loadPendingRequestCount}
                  />
                }
              />

              <Route
                path="/order-change-requests/:requestId"
                element={
                  <OrderChangeRequestDetailPage
                    token={session.token}
                    onRequestTasksChanged={loadPendingRequestCount}
                  />
                }
              />

              <Route
                path="/payments"
                element={
                  <PaymentsPage
                    onPaymentTasksChanged={loadPendingPaymentCount}
                    token={session.token}
                  />
                }
              />

              <Route
                path="/payments/:paymentId"
                element={
                  <PaymentDetailsPage
                    onPaymentTasksChanged={loadPendingPaymentCount}
                    token={session.token}
                  />
                }
              />

              <Route path="/products" element={<ProductsPage />} />

              <Route
                path="/products/new"
                element={<ProductCreatePage token={session.token} />}
              />

              <Route
                path="/products/:productId"
                element={<ProductEditPage token={session.token} />}
              />

              <Route
                path="/products/variants/new"
                element={<ProductVariantCreatePage token={session.token} />}
              />

              <Route
                path="/products/images/new"
                element={<ProductImageUploadPage token={session.token} />}
              />

              <Route
                path="/inventory"
                element={<InventoryPage token={session.token} />}
              />

              <Route
                path="/settings"
                element={
                  session.user.role === "admin" ? (
                    <SettingsPage token={session.token} />
                  ) : (
                    <Navigate
                      replace
                      state={{
                        accessNotice:
                          "Business settings are available to administrators only.",
                      }}
                      to="/"
                    />
                  )
                }
              />

              <Route
                path="/categories"
                element={<CategoriesPage token={session.token} />}
              />

              <Route
                path="/categories/:categoryId"
                element={<CategoryEditPage token={session.token} />}
              />

              <Route path="/profile" element={<StaffProfilePage user={session.user} token={session.token} />} />

              <Route path="/staff" element={session.user.role === "admin" ? <StaffManagementPage token={session.token} /> : <Navigate replace to="/" />} />

              <Route
                path="/customers"
                element={
                  session.user.role === "admin" ? (
                    <CustomersPage token={session.token} />
                  ) : (
                    <Navigate
                      replace
                      state={{
                        accessNotice:
                          "Customer directory is available to administrators only.",
                      }}
                      to="/"
                    />
                  )
                }
              />

              <Route
                path="/customers/:customerId"
                element={
                  session.user.role === "admin" ? (
                    <CustomerOrderHistoryPage token={session.token} />
                  ) : (
                    <Navigate
                      replace
                      state={{
                        accessNotice:
                          "Customer history is available to administrators only.",
                      }}
                      to="/"
                    />
                  )
                }
              />

              <Route
                path="/feedback"
                element={<FeedbacksPage token={session.token} />}
              />

              <Route
                path="/feedback/:feedbackId"
                element={<FeedbackDetailPage token={session.token} />}
              />

              <Route path="*" element={<Navigate replace to="/" />} />
            </Routes>
          </div>
        </section>
        <Footer />
      </main>
    </div>
  );
}

export default App;
