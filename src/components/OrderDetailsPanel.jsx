import { ListPagination } from "./ListPagination.jsx";
import { useListPagination } from "./useListPagination.js";
import SelectChevron from "./SelectChevron.jsx";
import { useState } from "react";
import { correctOrderStatus, updateOrderStatus, updatePreorderReceivedQuantity } from "../services/api.js";

function PreorderReceiptEditor({ item, order, token, onUpdated }) {
  const [quantity, setQuantity] = useState(String(item.preorder_received_quantity ?? 0));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const editable = ["confirmed", "processing", "ready_for_delivery", "ready_for_pickup"].includes(order.status);

  const save = async (event) => {
    event.preventDefault();
    const amount = Number(quantity);
    if (quantity.trim() === "" || !Number.isInteger(amount) || amount < 0 || amount > Number(item.quantity)) {
      setError(`Enter a whole number between 0 and ${item.quantity}.`);
      return;
    }
    try {
      setError("");
      setMessage("");
      setSaving(true);
      await updatePreorderReceivedQuantity(token, order.id, item.id, amount);
      await onUpdated(order.id);
      setMessage("Received quantity saved.");
    } catch (err) {
      setError(err.message || "Unable to save received quantity.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="rounded-xl border border-stone-200 bg-white p-4">
      <p className="font-semibold text-emerald-950">{item.product_name} · {item.color} · {item.size}</p>
      <p className="mt-1 text-sm text-slate-600">Ordered: {item.quantity} · Received and reserved: {item.preorder_received_quantity ?? 0}</p>
      {editable && <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="text-sm font-semibold text-slate-700">Received quantity
          <input aria-label={`Received quantity for ${item.product_name} ${item.color} ${item.size}`} className="mt-1 block w-28 rounded-lg border border-stone-300 px-3 py-2" type="number" min="0" max={item.quantity} step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} required />
        </label>
        <button className="rounded-lg bg-emerald-800 px-4 py-2 font-semibold text-white disabled:opacity-50" disabled={saving} type="submit">{saving ? "Saving…" : "Save received"}</button>
      </div>}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mt-2 text-sm text-emerald-700">{message}</p>}
    </form>
  );
}

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-AE", {
    style: "currency",
    currency: "AED",
  }).format(amount);
};

const formatDate = (dateValue) => {
  return new Intl.DateTimeFormat("en-AE", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(dateValue));
};

const formatText = (value) => {
  if (value === "deposit_submitted") return "receipt submitted · awaiting confirmation";
  return value ? value.replaceAll("_", " ") : "—";
};

const getNextStatus = (order) => {
  const nextStatusByCurrentStatus = {
    pending: "confirmed",
    confirmed: "processing",
    ready_for_delivery: "out_for_delivery",
    out_for_delivery: "delivered",
    ready_for_pickup: "picked_up",
  };

  if (order.status === "processing") {
    return order.delivery_method === "pickup"
      ? "ready_for_pickup"
      : "ready_for_delivery";
  }

  return nextStatusByCurrentStatus[order.status] || null;
};

const getCorrectionOptions = (order) => {
  const workflow =
    order.delivery_method === "pickup"
      ? ["pending", "confirmed", "processing", "ready_for_pickup"]
      : [
          "pending",
          "confirmed",
          "processing",
          "ready_for_delivery",
          "out_for_delivery",
        ];

  const currentIndex = workflow.indexOf(order.status);

  if (currentIndex <= 0) {
    return [];
  }

  return workflow.slice(0, currentIndex).reverse();
};

function OrderDetailsPanel({
  details,
  onClose,
  token,
  onStatusUpdated,
  currentUser,
}) {
  const { order, items, payments } = details;
  const itemPages = useListPagination(items);
  const receivedPages = useListPagination(items);
  const paymentPages = useListPagination(payments);

  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isConfirmingStatus, setIsConfirmingStatus] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [isCorrectionOpen, setIsCorrectionOpen] = useState(false);
  const [correctionStatus, setCorrectionStatus] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");
  const [correctionError, setCorrectionError] = useState("");
  const [isCorrecting, setIsCorrecting] = useState(false);
  const cancellationPending = Boolean(Number(order.cancellation_pending));
  const nextStatus = cancellationPending ? null : getNextStatus(order);
  const correctionOptions = getCorrectionOptions(order);
  const canCorrectOrder =
    !cancellationPending && currentUser?.role === "admin" && correctionOptions.length > 0;
  const isPreorderWaitingForDeposit =
    order.fulfillment_type === "preorder" &&
    order.status === "pending" &&
    order.payment_status !== "deposit_confirmed";

  const handleAdvanceStatus = () => {
    if (nextStatus) {
      setStatusError("");
      setIsConfirmingStatus(true);
    }
  };

  const handleConfirmStatus = async () => {
    try {
      setStatusError("");
      setIsUpdatingStatus(true);

      await updateOrderStatus(token, order.id, nextStatus);
      await onStatusUpdated(order.id);
      setIsConfirmingStatus(false);
    } catch (error) {
      setStatusError(error.message);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleOpenCorrection = () => {
    setCorrectionError("");
    setCorrectionReason("");
    setCorrectionStatus(correctionOptions[0] || "");
    setIsCorrectionOpen(true);
  };

  const handleConfirmCorrection = async () => {
    if (correctionReason.trim().length < 10) {
      setCorrectionError(
        "Please write a correction reason with at least 10 characters.",
      );
      return;
    }

    try {
      setCorrectionError("");
      setIsCorrecting(true);

      await correctOrderStatus(
        token,
        order.id,
        correctionStatus,
        correctionReason.trim(),
      );

      await onStatusUpdated(order.id);
      setIsCorrectionOpen(false);
    } catch (error) {
      setCorrectionError(error.message);
    } finally {
      setIsCorrecting(false);
    }
  };

  return (
    <section className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 md:p-6">
      <div className="flex flex-col gap-4 border-b border-emerald-200 pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-amber-700">ORDER DETAILS</p>
          <h3 className="mt-1 text-2xl font-bold text-emerald-950">
            {order.order_number}
          </h3>
          <p className="mt-1 text-sm capitalize text-slate-600">
            {formatText(order.fulfillment_type)} · {formatText(order.status)}
          </p>
        </div>

        <button
          className="rounded-lg border border-emerald-800 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
          onClick={onClose}
          type="button"
        >
          Back to orders
        </button>
      </div>

      {cancellationPending && <p role="status" className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Status updates are paused while a cancellation request is pending. Review it under Requests.</p>}
      {statusError && (
        <p className="mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
          Unable to update order status: {statusError}
        </p>
      )}

      {isPreorderWaitingForDeposit && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          This preorder cannot be confirmed yet. Staff must confirm the 20%
          deposit payment first.
        </div>
      )}

      {nextStatus && !isPreorderWaitingForDeposit && (
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-emerald-950">
              Next operational action
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Move this order to:{" "}
              <span className="font-semibold capitalize">
                {formatText(nextStatus)}
              </span>
            </p>
          </div>

          <button
            className="rounded-lg bg-emerald-900 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            onClick={handleAdvanceStatus}
            type="button"
          >
            Review update
          </button>
        </div>
      )}

      {isConfirmingStatus && nextStatus && (
        <div className="mt-5 rounded-xl border-2 border-amber-300 bg-amber-50 p-5">
          <p className="text-sm font-semibold text-amber-800">
            Confirm order status update
          </p>

          <p className="mt-2 text-sm text-slate-700">
            You are about to change this order from{" "}
            <span className="font-semibold capitalize">
              {formatText(order.status)}
            </span>{" "}
            to{" "}
            <span className="font-semibold capitalize">
              {formatText(nextStatus)}
            </span>
            .
          </p>

          <p className="mt-2 text-sm text-slate-600">
            Please check the order details before confirming. A future status
            correction will require an admin reason.
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isUpdatingStatus}
              onClick={() => setIsConfirmingStatus(false)}
              type="button"
            >
              Cancel
            </button>

            <button
              className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isUpdatingStatus}
              onClick={handleConfirmStatus}
              type="button"
            >
              {isUpdatingStatus
                ? "Updating..."
                : `Yes, mark as ${formatText(nextStatus)}`}
            </button>
          </div>
        </div>
      )}

      {canCorrectOrder && !isCorrectionOpen && (
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-amber-900">
              Admin correction
            </p>
            <p className="mt-1 text-sm text-amber-800">
              Correct a mistaken status update. A written reason is required and
              will be saved in the permanent history.
            </p>
          </div>

          <button
            className="rounded-lg border border-amber-700 bg-white px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100"
            onClick={handleOpenCorrection}
            type="button"
          >
            Correct status
          </button>
        </div>
      )}

      {isCorrectionOpen && (
        <div className="mt-5 rounded-xl border-2 border-amber-400 bg-amber-50 p-5">
          <p className="text-sm font-semibold text-amber-900">
            Correct order status
          </p>

          <p className="mt-2 text-sm text-amber-800">
            This is an admin action. It moves the order back to an earlier stage
            and saves your reason permanently.
          </p>

          <label className="mt-4 block text-sm font-semibold text-slate-700">
            Correct status
            <span className="relative mt-2 block"><select
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-600 appearance-none pr-16"
              disabled={isCorrecting}
              onChange={(event) => setCorrectionStatus(event.target.value)}
              value={correctionStatus}
            >
              {correctionOptions.map((status) => (
                <option key={status} value={status}>
                  {formatText(status)}
                </option>
              ))}
            </select><SelectChevron /></span>
          </label>

          <label className="mt-4 block text-sm font-semibold text-slate-700">
            Correction reason
            <textarea
              className="mt-2 min-h-28 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-amber-600"
              disabled={isCorrecting}
              onChange={(event) => setCorrectionReason(event.target.value)}
              placeholder="Example: The package was not finished after quality checking."
              value={correctionReason}
            />
          </label>

          {correctionError && (
            <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {correctionError}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isCorrecting}
              onClick={() => setIsCorrectionOpen(false)}
              type="button"
            >
              Cancel
            </button>

            <button
              className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isCorrecting}
              onClick={handleConfirmCorrection}
              type="button"
            >
              {isCorrecting ? "Correcting..." : "Save correction"}
            </button>
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <article className="rounded-xl bg-white p-4">
          <h4 className="font-semibold text-emerald-950">Customer</h4>
          <p className="mt-3 font-medium">{order.customer_name}</p>
          <p className="mt-1 text-sm text-slate-600">{order.customer_email}</p>
          <p className="mt-1 text-sm text-slate-600">{order.customer_phone}</p>
        </article>

        <article className="rounded-xl bg-white p-4">
          <h4 className="font-semibold text-emerald-950">Delivery or pickup</h4>
          <p className="mt-3 text-sm capitalize">
            {formatText(order.delivery_method)}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {order.delivery_address ||
              order.pickup_time_slot ||
              "No address recorded"}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Zone: {order.delivery_zone_name || "Pickup"}
          </p>
        </article>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <article className="rounded-xl bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total
          </p>
          <p className="mt-2 text-xl font-bold">
            {formatCurrency(order.total_amount)}
          </p>
        </article>

        <article className="rounded-xl bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Payment status
          </p>
          <p className="mt-2 text-lg font-bold capitalize">
            {formatText(order.payment_status)}
          </p>
        </article>

        <article className="rounded-xl bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Created
          </p>
          <p className="mt-2 text-sm font-medium">
            {formatDate(order.created_at)}
          </p>
        </article>
      </div>

      <div className="mt-6">
        <h4 className="font-semibold text-emerald-950">Items</h4>

        <div className="mt-3 overflow-x-auto rounded-xl bg-white">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="border-b border-stone-200 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Variant</th>
                <th className="px-4 py-3">Quantity</th>
                <th className="px-4 py-3">Line total</th>
              </tr>
            </thead>

            <tbody>
              {itemPages.items.map((item) => (
                <tr
                  className="border-b border-stone-100 last:border-b-0"
                  key={item.id}
                >
                  <td className="px-4 py-3">
                    <p className="font-medium">{item.product_name}</p>
                    <p className="mt-1 text-xs text-slate-500">{item.sku}</p>
                  </td>
                  <td className="px-4 py-3">
                    {item.color} · {item.size}
                  </td>
                  <td className="px-4 py-3">{item.quantity}</td>
                  <td className="px-4 py-3 font-semibold">
                    {formatCurrency(item.line_total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <ListPagination pagination={itemPages} />
        </div>
      </div>

      <section aria-label="Order price breakdown" className="mt-4 rounded-xl bg-white p-4 text-sm">
        <dl className="ml-auto max-w-sm space-y-2">
          <div className="flex justify-between gap-4"><dt>Items subtotal</dt><dd className="font-semibold">{formatCurrency(order.subtotal)}</dd></div>
          <div className="flex justify-between gap-4"><dt>Delivery fee</dt><dd className="font-semibold">{formatCurrency(order.delivery_fee)}</dd></div>
          <div className="flex justify-between gap-4 border-t border-stone-200 pt-2 text-base font-bold"><dt>Grand total</dt><dd>{formatCurrency(order.total_amount)}</dd></div>
          {payments.filter((payment) => payment.payment_type === "deposit").map((payment) => (
            <div className="flex justify-between gap-4" key={payment.id}><dt>Deposit ({formatText(payment.status)})</dt><dd>− {formatCurrency(payment.amount)}</dd></div>
          ))}
          {payments.filter((payment) => payment.payment_type === "remaining_balance").map((payment) => (
            <div className="flex justify-between gap-4 font-semibold" key={payment.id}><dt>Balance after deposit ({formatText(payment.status)})</dt><dd>{formatCurrency(payment.amount)}</dd></div>
          ))}
        </dl>
        {payments.some((payment) => payment.payment_type === "deposit" && payment.status !== "confirmed") && <p className="mt-3 text-right text-xs text-slate-500">The balance shown assumes the deposit is confirmed.</p>}
      </section>
      {order.fulfillment_type === "preorder" && (
        <section className="mt-6">
          <h4 className="font-semibold text-emerald-950">Preorder items received</h4>
          <p className="mt-1 text-sm text-slate-600">Record items received for this order. These items are reserved for this customer and are not added to available shop stock.</p>
          <div className="mt-3 space-y-3">
            {receivedPages.items.map((item) => <PreorderReceiptEditor key={item.id} item={item} order={order} token={token} onUpdated={onStatusUpdated} />)}
            <ListPagination pagination={receivedPages} />
          </div>
        </section>
      )}

      <div className="mt-6">
        <h4 className="font-semibold text-emerald-950">Payment records</h4>

        <div className="mt-3 overflow-x-auto rounded-xl bg-white">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="border-b border-stone-200 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Amount</th>
              </tr>
            </thead>

            <tbody>
              {paymentPages.items.map((payment) => (
                <tr
                  className="border-b border-stone-100 last:border-b-0"
                  key={payment.id}
                >
                  <td className="px-4 py-3 capitalize">
                    {formatText(payment.payment_type)}
                  </td>
                  <td className="px-4 py-3 capitalize">
                    {formatText(payment.payment_method)}
                  </td>
                  <td className="px-4 py-3 capitalize">
                    {formatText(payment.status)}
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    {formatCurrency(payment.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <ListPagination pagination={paymentPages} />
        </div>
      </div>
    </section>
  );
}

export default OrderDetailsPanel;
