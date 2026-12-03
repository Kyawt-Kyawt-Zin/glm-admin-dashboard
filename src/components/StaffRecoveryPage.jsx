import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { completeStaffReset, requestStaffReset, verifyAdminEmail } from "../services/api.js";
export default function StaffRecoveryPage({ mode }) {
  const location = useLocation();
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("token") || "");
  const [email,setEmail] = useState(() => location.state?.email || "");
  const [password,setPassword] = useState("");
  const [confirmation,setConfirmation] = useState("");
  const [showPassword,setShowPassword] = useState(false);
  const [showConfirmation,setShowConfirmation] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [message,setMessage] = useState("");
  // Keep the secret out of the address bar and browser history after initial render.
  useEffect(() => { if (window.location.hash) window.history.replaceState(window.history.state,"",window.location.pathname); }, []);
  const submit=async event=>{
    event.preventDefault(); setError("");
    if(mode === "reset" && password !== confirmation) {setError("Passwords do not match.");return;}
    setBusy(true);
    try {
      if(mode === "forgot") { await requestStaffReset(email); setMessage("If an active dashboard account exists for that email, a link will be sent. Please check your inbox and spam folder."); }
      else if(mode === "reset") { await completeStaffReset(token,password); setMessage("Your password is saved. Please sign in with it."); }
      else { await verifyAdminEmail(token); setMessage("Your email is confirmed. Sign out and sign in with your new email."); }
    } catch(err) {setError(err.message || "Something went wrong. Please try again.");} finally {setBusy(false);}
  };
  const title = mode === "forgot" ? "Forgot your password?" : mode === "reset" ? "Set your password" : "Confirm your new email";
  return <main className="flex min-h-screen items-center justify-center bg-stone-100 p-5"><section className="w-full max-w-md rounded-2xl bg-white p-7 shadow-lg"><p className="text-sm font-semibold tracking-wide text-amber-700">GOLDEN LOOM MYANMAR · STAFF PORTAL</p><h1 className="mt-2 text-2xl font-bold text-emerald-950">{title}</h1>{message ? <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-emerald-900">{message}</p> : <form onSubmit={submit} className="mt-5 space-y-4">
    {mode === "forgot" && <label className="block text-sm font-semibold">Email address <span className="text-red-600">(Required)</span><input className="mt-2 w-full rounded-lg border border-stone-300 px-4 py-3" type="email" value={email} onChange={event=>setEmail(event.target.value)} autoComplete="email" required /></label>}
    {mode === "reset" && <><p className="text-sm text-slate-600">Choose at least 12 characters.</p><label className="block text-sm font-semibold">New password <span className="text-red-600">(Required)</span><div className="relative"><input className="mt-2 w-full rounded-lg border border-stone-300 px-4 py-3 pr-12" type={showPassword ? "text" : "password"} value={password} onChange={event=>setPassword(event.target.value)} autoComplete="new-password" minLength={12} required /><button className="absolute right-3 top-5" type="button" onClick={()=>setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div></label><label className="block text-sm font-semibold">Confirm password <span className="text-red-600">(Required)</span><div className="relative"><input className="mt-2 w-full rounded-lg border border-stone-300 px-4 py-3 pr-12" type={showConfirmation ? "text" : "password"} value={confirmation} onChange={event=>setConfirmation(event.target.value)} autoComplete="new-password" minLength={12} required /><button className="absolute right-3 top-5" type="button" onClick={()=>setShowConfirmation(!showConfirmation)} aria-label={showConfirmation ? "Hide confirm password" : "Show confirm password"}>{showConfirmation ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div></label></>}
    {mode === "verify" && <p className="text-sm text-slate-600">Confirm that you own this email address. Your dashboard sessions will be signed out.</p>}
    {mode !== "forgot" && !token && <p className="text-sm text-rose-700">This link is missing or expired. Request a new link.</p>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<button disabled={busy || (mode !== "forgot" && !token)} className="rounded-lg bg-emerald-900 px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? "Please wait…" : mode === "forgot" ? "Send reset link" : mode === "reset" ? "Save password" : "Confirm email"}</button></form>}
    <Link className="mt-6 inline-block font-semibold text-emerald-800 underline" to="/">Back to sign in</Link></section></main>;
}
