import { ListPagination } from "./ListPagination.jsx";
import { useListPagination } from "./useListPagination.js";
import SelectChevron from "./SelectChevron.jsx";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getOrderById, getOrders } from "../services/api.js";
import OrderDetailsPanel from "./OrderDetailsPanel.jsx";
import { Eye, BookOpen, RefreshCw } from "lucide-react";
import LoadingState from "./LoadingState.jsx";

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-AE", {
    style: "currency",
    currency: "AED",
  }).format(amount);
};

const formatText = (value) => {
  if (["deposit_submitted", "payment_submitted"].includes(value)) return "receipt submitted · awaiting confirmation";
  return value ? value.replaceAll("_", " ") : "—";
};

const statusStyle = (status) => {
  const styles = {
    pending: "bg-amber-100 text-amber-800",
    confirmed: "bg-blue-100 text-blue-800",
    processing: "bg-violet-100 text-violet-800",
    ready_for_delivery: "bg-cyan-100 text-cyan-800",
    out_for_delivery: "bg-sky-100 text-sky-800",
    ready_for_pickup: "bg-indigo-100 text-indigo-800",
    delivered: "bg-emerald-100 text-emerald-800",
    cancelled: "bg-red-100 text-red-800",
  };

  return styles[status] || "bg-stone-100 text-stone-700";
};

const ongoingStatuses = [
  "pending",
  "confirmed",
  "processing",
  "ready_for_delivery",
  "out_for_delivery",
  "ready_for_pickup",
];

const completedStatuses = ["delivered", "picked_up"];

function OrdersPage({ token, currentUser, onPendingOrderCountChange }) {
  const [orders, setOrders] = useState([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasLoadedOrders, setHasLoadedOrders] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [selectedOrderDetails, setSelectedOrderDetails] = useState(null);
  const [detailsError, setDetailsError] = useState("");
  const [isDetailsLoading, setIsDetailsLoading] = useState(false);
  const [orderGroup, setOrderGroup] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [search, setSearch] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    setIsLoadingOrders(true);
    getOrders(token).then((data) => {
      if (!active) return;
      setOrders(data);
      setHasLoadedOrders(true);
      setErrorMessage("");
      onPendingOrderCountChange?.(data.filter((order) => order.status === "pending").length);
    }).catch((error) => {
      if (active) setErrorMessage(error.message || "Unable to load orders.");
    }).finally(() => { if (active) setIsLoadingOrders(false); });
    return () => { active = false; };
  }, [token, onPendingOrderCountChange]);
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const matchesGroup =
        orderGroup === "all" ||
        (orderGroup === "ongoing" && ongoingStatuses.includes(order.status)) ||
        (orderGroup === "completed" &&
          completedStatuses.includes(order.status)) ||
        (orderGroup === "cancelled" && order.status === "cancelled");

      const matchesPayment =
        paymentFilter === "all" || order.payment_status === paymentFilter;

      const term = search.trim().toLowerCase();
      const matchesSearch = !term || [order.order_number, order.customer_name, order.customer_email].some((value) => String(value || "").toLowerCase().includes(term));
      return matchesGroup && matchesPayment && matchesSearch;
    });
  }, [orders, orderGroup, paymentFilter, search]);

  const orderGroupCounts = {
    all: orders.length,
    ongoing: orders.filter((order) => ongoingStatuses.includes(order.status))
      .length,
    completed: orders.filter((order) =>
      completedStatuses.includes(order.status),
    ).length,
    cancelled: orders.filter((order) => order.status === "cancelled").length,
  };

  const handleViewDetails = async (orderId) => {
    try {
      setDetailsError("");
      setSelectedOrderDetails(null);
      setIsDetailsLoading(true);

      const detailsData = await getOrderById(token, orderId);
      setSelectedOrderDetails(detailsData);
    } catch (error) {
      setDetailsError(error.message);
    } finally {
      setIsDetailsLoading(false);
    }
  };

  const handleStatusUpdated = async (orderId) => {
    try {
      setDetailsError("");
      setIsDetailsLoading(true);

      const [ordersData, detailsData] = await Promise.all([
        getOrders(token),
        getOrderById(token, orderId),
      ]);

      setOrders(ordersData);
      setSelectedOrderDetails(detailsData);
    } catch (error) {
      setDetailsError(error.message);
    } finally {
      setIsDetailsLoading(false);
    }
  };

  const pagination = useListPagination(filteredOrders);
  const refreshOrders = async () => {
    try {
      setIsRefreshing(true);
      setErrorMessage("");
      setRefreshMessage("");
      const data = await getOrders(token);
      setOrders(data);
      setHasLoadedOrders(true);
      onPendingOrderCountChange?.(data.filter((order) => order.status === "pending").length);
      pagination.setPage(1);
      setRefreshMessage("Orders updated. Current filters still apply.");
    } catch (error) {
      setErrorMessage(error.message || "Unable to refresh orders.");
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm md:p-6">
      <div className="mb-6">
        <p className="text-sm font-semibold text-amber-700">ORDER MANAGEMENT</p>
        <h3 className="mt-1 text-2xl font-bold">All orders</h3>
        <p className="mt-2 text-sm text-slate-600">
          Review customer orders, payment status, and delivery progress.
        </p>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <button type="button" onClick={refreshOrders} disabled={isLoadingOrders || isRefreshing} aria-busy={isRefreshing} className="inline-flex items-center gap-2 rounded-xl border border-emerald-700 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-900 shadow-sm transition hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-60">
          <RefreshCw aria-hidden="true" size={17} className={isRefreshing ? "animate-spin motion-reduce:animate-none" : ""} />
          {isRefreshing ? "Refreshing orders…" : "Refresh orders"}
        </button>
        <span role="status" className="text-sm text-emerald-800">{refreshMessage}</span>
      </div>
      {isLoadingOrders && <LoadingState label="Loading orders" />}
      {hasLoadedOrders && <div className="mb-6 flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          {[
            ["all", "All orders"],
            ["ongoing", "Ongoing"],
            ["completed", "Completed"],
            ["cancelled", "Cancelled"],
          ].map(([groupKey, label]) => (
            <button
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                orderGroup === groupKey
                  ? "bg-emerald-900 text-white"
                  : "bg-stone-100 text-slate-700 hover:bg-stone-200"
              }`}
              key={groupKey}
              onClick={() => {
                setOrderGroup(groupKey);

                if (groupKey !== "cancelled") {
                  setPaymentFilter("all");
                }
              }}
              type="button"
            >
              {label} ({orderGroupCounts[groupKey]})
            </button>
          ))}
        </div>

        <label className="block text-sm font-semibold text-slate-700" htmlFor="order-search">Search orders
          <input id="order-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by customer name, email or order ID" className="mt-2 w-full rounded-xl border border-stone-300 px-4 py-3 font-normal outline-none focus:border-emerald-700" />
        </label>
        <p className="text-sm text-slate-500">Orders with pending cancellation requests are available under Requests until reviewed.</p>
        {orderGroup === "cancelled" && (
          <label className="flex flex-col gap-2 text-sm font-semibold text-slate-700 sm:flex-row sm:items-center">
            Refund/payment result
            <span className="relative block"><select
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-emerald-700 appearance-none pr-16"
              onChange={(event) => setPaymentFilter(event.target.value)}
              value={paymentFilter}
            >
              <option value="all">All cancellation payments</option>
              <option value="refund_pending">Refund pending</option>
              <option value="refunded">Refunded</option>
              <option value="deposit_forfeited">Deposit forfeited</option>
              <option value="unpaid">Unpaid</option>
              <option value="deposit_pending">Deposit pending</option>
              <option value="deposit_submitted">Receipt submitted</option>
            </select><SelectChevron /></span>
          </label>
        )}
      </div>}

      {errorMessage && (
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          Unable to load orders: {errorMessage}
          <button type="button" onClick={refreshOrders} disabled={isRefreshing} className="ml-3 font-semibold underline">Try again</button>
        </p>
      )}

      {hasLoadedOrders && !isLoadingOrders && filteredOrders.length === 0 && (
        <p className="rounded-lg bg-stone-50 p-4 text-sm text-slate-600">
          No orders match the selected filters or search.
        </p>
      )}

      {hasLoadedOrders && !isLoadingOrders && filteredOrders.length > 0 && (
        <>
          <div className="space-y-4 lg:hidden">
            {pagination.items.map((order) => (
              <article key={order.id} className="rounded-xl border border-stone-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Order</p>
                    <p className="mt-1 break-all font-semibold text-emerald-950">{order.order_number}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusStyle(order.status)}`}>
                    {formatText(order.status)}
                  </span>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                  <div><dt className="text-xs font-semibold uppercase text-slate-500">Customer</dt><dd className="mt-1 break-words font-medium">{order.customer_name}</dd></div>
                  <div><dt className="text-xs font-semibold uppercase text-slate-500">Fulfillment</dt><dd className="mt-1 capitalize">{formatText(order.fulfillment_type)} · {formatText(order.delivery_method)}</dd></div>
                  <div><dt className="text-xs font-semibold uppercase text-slate-500">Payment</dt><dd className="mt-1 capitalize">{formatText(order.payment_status)}{order.bank_payment_overdue && <span className="ml-2 font-bold text-rose-700">Payment overdue</span>}</dd></div>
                  <div><dt className="text-xs font-semibold uppercase text-slate-500">Total</dt><dd className="mt-1 font-semibold">{formatCurrency(order.total_amount)}</dd></div>
                </dl>
                <button className="mt-4 inline-flex items-center gap-2 rounded-lg border border-emerald-800 px-3 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50" onClick={() => navigate(`/orders/${order.id}`)} type="button">
                  <Eye aria-hidden="true" className="h-4 w-4" /> View order
                </button>
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto lg:block">
          <table className="w-full min-w-[900px] table-fixed text-left text-sm">
            <thead className="border-b border-stone-200 text-[11px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="w-[18%] px-3 py-3 font-semibold">Order</th>
                <th className="w-[15%] px-3 py-3 font-semibold">Customer</th>
                <th className="w-[18%] px-3 py-3 font-semibold">
                  Fulfillment / delivery
                </th>
                <th className="w-[15%] px-3 py-3 font-semibold">Status</th>
                <th className="w-[13%] px-3 py-3 font-semibold">Payment</th>
                <th className="w-[12%] px-3 py-3 font-semibold">Total</th>
                <th className="w-[9%] px-3 py-3 font-semibold">Action</th>
              </tr>
            </thead>

            <tbody>
              {pagination.items.map((order) => (
                <tr
                  className={`border-b border-stone-100 last:border-b-0 ${
                    selectedOrderDetails?.order.id === order.id
                      ? "bg-emerald-50"
                      : "hover:bg-stone-50"
                  }`}
                  key={order.id}
                >
                  <td className="break-words px-3 py-4 font-semibold text-emerald-950">
                    {order.order_number}
                  </td>

                  <td className="px-3 py-4 font-medium">
                    {order.customer_name}
                  </td>

                  <td className="px-3 py-4">
                    <p className="capitalize">
                      {formatText(order.fulfillment_type)}
                    </p>
                    <p className="mt-1 text-xs capitalize text-slate-500">
                      {formatText(order.delivery_method)}
                    </p>
                  </td>

                  <td className="px-3 py-4">
                    <span
                      className={`inline-block rounded-full px-3 py-1 text-center text-xs font-semibold capitalize ${statusStyle(
                        order.status,
                      )}`}
                    >
                      {formatText(order.status)}
                    </span>
                  </td>

                  <td className="px-3 py-4 capitalize">
                    {formatText(order.payment_status)}
                    {order.bank_payment_overdue && <p className="mt-1 text-xs font-bold text-rose-700">Payment overdue</p>}
                  </td>

                  <td className="px-3 py-4 font-semibold">
                    {formatCurrency(order.total_amount)}
                  </td>

                  <td className="px-3 py-4">
                    <button
                      aria-label={
                        selectedOrderDetails?.order.id === order.id
                          ? "Viewing order details"
                          : "View order details"
                      }
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition ${
                        selectedOrderDetails?.order.id === order.id
                          ? "bg-emerald-900 text-white"
                          : "border border-emerald-800 text-emerald-900 hover:bg-emerald-50"
                      }`}
                      onClick={() => navigate(`/orders/${order.id}`)}
                      title={
                        selectedOrderDetails?.order.id === order.id
                          ? "Viewing order details"
                          : "View order details"
                      }
                      type="button"
                    >
                      {selectedOrderDetails?.order.id === order.id ? (
                        <BookOpen aria-hidden="true" className="h-4 w-4" />
                      ) : (
                        <Eye aria-hidden="true" className="h-4 w-4" />
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {isDetailsLoading && (
            <p className="mt-5 text-sm text-slate-500">
              Loading order details...
            </p>
          )}

          {detailsError && (
            <p className="mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
              Unable to load order details: {detailsError}
            </p>
          )}

          {selectedOrderDetails && (
            <OrderDetailsPanel
              currentUser={currentUser}
              details={selectedOrderDetails}
              onClose={() => setSelectedOrderDetails(null)}
              onStatusUpdated={handleStatusUpdated}
              token={token}
            />
          )}
        </>
      )}
      <ListPagination pagination={pagination} />
    </section>
  );
}

export default OrdersPage;
