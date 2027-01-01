// app/login/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, User, ArrowLeft, Store, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getHomePath } from "@/lib/role-home";

const field =
  "w-full bg-[#FAF7F2] border border-stone-300 rounded-xl pl-10 pr-4 py-3 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[#D94E1F]";
const icon = "w-4 h-4 text-[#D94E1F] absolute left-3.5 top-1/2 -translate-y-1/2";

export default function LoginPage() {
  const router = useRouter();
  const [isSignUp, setIsSignUp] = useState(false);
  const [isRestaurant, setIsRestaurant] = useState(false);
  const [restaurantName, setRestaurantName] = useState("");
  const [area, setArea] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const redirectUser = async (userId: string) => {
    router.push(await getHomePath(userId));
    router.refresh();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      if (isSignUp) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              ...(isRestaurant && {
                restaurant_name: restaurantName.trim(),
                area: area.trim(),
              }),
            },
          },
        });

        if (signUpError) return setError(signUpError.message);
        if (!data.session || !data.user) {
          return setError("Check your email to confirm your account, then sign in.");
        }
        await redirectUser(data.user.id);
        return;
      }

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError || !data.user) {
        return setError(signInError?.message || "Invalid login credentials.");
      }
      await redirectUser(data.user.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FAF7F2] text-zinc-900 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/logo.png?v=3"
              alt="The SP Food"
              className="w-11 h-11 rounded-full object-cover border-2 border-[#D94E1F]"
            />
            <span className="font-extrabold text-lg">The SP Food</span>
          </Link>
          <Link href="/" className="text-xs font-semibold text-zinc-600 hover:text-zinc-900 flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Storefront
          </Link>
        </div>

        <div>
          <h1 className="text-2xl font-extrabold">{isSignUp ? "Create an account" : "Welcome back"}</h1>
          <p className="text-sm text-zinc-600 mt-1">
            {isSignUp
              ? "Sign up to order food or to list your restaurant."
              : "Sign in to your Customer, Restaurant, or Rider account."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignUp && (
            <>
              <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={isRestaurant}
                  onChange={(e) => setIsRestaurant(e.target.checked)}
                  className="accent-[#D94E1F] w-4 h-4"
                />
                I am registering a restaurant
              </label>
              <div className="relative">
                <User className={icon} />
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name" className={field} />
              </div>
              {isRestaurant && (
                <>
                  <div className="relative">
                    <Store className={icon} />
                    <input required value={restaurantName} onChange={(e) => setRestaurantName(e.target.value)} placeholder="Restaurant name" className={field} />
                  </div>
                  <div className="relative">
                    <MapPin className={icon} />
                    <input required value={area} onChange={(e) => setArea(e.target.value)} placeholder="Area" className={field} />
                  </div>
                </>
              )}
            </>
          )}

          <div className="relative">
            <Mail className={icon} />
            <input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" className={field} />
          </div>
          <div className="relative">
            <Lock className={icon} />
            <input
              required
              type="password"
              minLength={isSignUp ? 8 : undefined}
              autoComplete={isSignUp ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isSignUp ? "Password (min 8 characters)" : "Password"}
              className={field}
            />
          </div>

          {!isSignUp && (
            <Link href="/forgot-password" className="block text-right text-xs text-[#D94E1F] font-bold hover:underline">
              Forgot password?
            </Link>
          )}

          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#D94E1F] hover:bg-[#BD3F14] disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-colors cursor-pointer"
          >
            {loading ? "Please wait..." : isSignUp ? "Create Account" : "Sign In"}
          </button>
        </form>

        <p className="text-center text-sm text-zinc-600">
          {isSignUp ? "Already have an account?" : "New to The SP Food?"}{" "}
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp);
              setError("");
            }}
            className="text-[#D94E1F] font-bold hover:underline cursor-pointer"
          >
            {isSignUp ? "Sign In" : "Create Account"}
          </button>
        </p>
      </div>
    </main>
  );
}