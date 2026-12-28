// app/login/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Flame, Mail, Lock, User, ArrowLeft, Store, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const field =
  "w-full bg-[#0F1115] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white outline-none focus:border-[#FF5A1F]";
const icon = "w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2";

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

  // Send each user to the right place
  const redirectUser = async (userId: string) => {
    const supabase = createClient();
    const { data: restaurant } = await supabase
      .from("restaurants")
      .select("id")
      .eq("owner_id", userId)
      .maybeSingle();

    if (restaurant) {
      router.push("/admin/menu");
    } else {
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).single();
      router.push(profile?.role === "rider" ? "/rider" : "/");
    }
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
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              ...(isRestaurant && { restaurant_name: restaurantName, area }),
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

      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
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
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-[#181B20] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-[#FF5A1F] flex items-center justify-center">
              <Flame className="w-5 h-5 text-white fill-white" />
            </span>
            <span className="font-bold text-lg text-white">
              The SP <span className="text-[#FF5A1F]">Food</span>
            </span>
          </Link>
          <Link href="/" className="text-xs text-zinc-400 hover:text-white flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Storefront
          </Link>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-white">{isSignUp ? "Create an account" : "Welcome back"}</h1>
          <p className="text-xs text-zinc-400 mt-1">
            {isSignUp
              ? "Sign up to order food or to list your restaurant."
              : "Sign in to your Customer, Restaurant, or Rider account."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignUp && (
            <>
              <label className="flex items-center gap-2 text-sm text-zinc-300">
                <input type="checkbox" checked={isRestaurant} onChange={(e) => setIsRestaurant(e.target.checked)} />
                I am registering a restaurant
              </label>
              <div className="relative">
                <User className={icon} />
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className={field} />
              </div>
              {isRestaurant && (
                <>
                  <div className="relative">
                    <Store className={icon} />
                    <input required value={restaurantName} onChange={(e) => setRestaurantName(e.target.value)} placeholder="Restaurant Name" className={field} />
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
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" className={field} />
          </div>
          <div className="relative">
            <Lock className={icon} />
            <input required type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min 6 characters)" className={field} />
          </div>

          {!isSignUp && (
            <Link href="/forgot-password" className="block text-right text-xs text-[#FF5A1F] font-semibold hover:underline">
              Forgot password?
            </Link>
          )}

          {error && <p className="text-xs text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#FF5A1F] hover:bg-[#e04e18] disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-colors"
          >
            {loading ? "Please wait..." : isSignUp ? "Create Account" : "Sign In"}
          </button>
        </form>

        <p className="text-center text-xs text-zinc-400">
          {isSignUp ? "Already have an account?" : "New to The SP Food?"}{" "}
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp);
              setError("");
            }}
            className="text-[#FF5A1F] font-semibold hover:underline"
          >
            {isSignUp ? "Sign In" : "Create Account"}
          </button>
        </p>
      </div>
    </div>
  );
}