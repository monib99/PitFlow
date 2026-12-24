"use client";

/* Sign-in, the signed-in person's profile and what their role lets them do. */

import { createContext, useContext, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { DEMO_MODE, DEMO_SHOP_ID, supabase } from "./supabase";

export type Role = "pending" | "staff" | "manager" | "superadmin";
export type Profile = { id: string; shop_id: string | null; email: string | null; full_name: string | null; role: Role };

type Auth = {
  profile: Profile;
  shopName: string;
  /** The demo shop: made-up records, example suppliers and staff, and a reset button. */
  isDemo: boolean;
  /** Runs PitFlow itself (creates shops). Separate from any role inside a shop. */
  platformAdmin: boolean;
  /** Platform admins and partners: can open the Management page. */
  platformTeam: boolean;
  signOut: () => Promise<void>;
  can: { profit: boolean; purchases: boolean; team: boolean; delete: boolean; expenses: boolean; wages: boolean; reports: boolean };
};

const DEMO_PROFILE: Profile = { id: "demo", shop_id: "demo", email: null, full_name: "Business Owner", role: "superadmin" };

export const ROLE_LABEL: Record<Role, string> = { pending: "Waiting for approval", staff: "Staff", manager: "Manager", superadmin: "Super admin" };

function permissions(role: Role) {
  const boss = role === "manager" || role === "superadmin";
  const owner = role === "superadmin";
  return { profit: boss, purchases: boss, team: owner, delete: boss, expenses: boss, wages: owner, reports: boss };
}

const Ctx = createContext<Auth>({ profile: DEMO_PROFILE, shopName: "Demo Tyres Ltd", isDemo: true, platformAdmin: false, platformTeam: false, signOut: async () => {}, can: permissions("superadmin") });
export const useAuth = () => useContext(Ctx);

/** Which part of PitFlow the address asks for. Only "shop" needs the person to belong to a shop. */
export type View = "shop" | "admin" | "management";

type State = { status: "loading" } | { status: "out" } | { status: "in"; session: Session; profile: Profile | null; shopName: string; platformAdmin: boolean; platformTeam: boolean };

export function AuthGate({ children, splash, login, pending, view }: { children: React.ReactNode; splash: React.ReactNode; login: React.ReactNode; pending: (p: Profile, signOut: () => void, platformTeam: boolean) => React.ReactNode; view: View }) {
  const [state, setState] = useState<State>(DEMO_MODE ? { status: "loading" } : { status: "loading" });

  useEffect(() => {
    if (DEMO_MODE) return;
    const sb = supabase();
    const load = async (session: Session | null) => {
      if (!session) return setState({ status: "out" });
      const [{ data: profile }, { data: isAdmin }, { data: platformRole }] = await Promise.all([
        sb.from("profiles").select("id, shop_id, email, full_name, role").eq("id", session.user.id).maybeSingle(),
        sb.rpc("is_platform_admin", { uid: session.user.id }),
        sb.rpc("my_platform_role"),
      ]);
      let shopName = "Your shop";
      if (profile?.shop_id) {
        const { data: shop } = await sb.from("shops").select("name").eq("id", profile.shop_id).maybeSingle();
        if (shop?.name) shopName = shop.name;
      }
      setState({ status: "in", session, profile: (profile as Profile) ?? null, shopName, platformAdmin: isAdmin === true, platformTeam: isAdmin === true || platformRole === "partner" });
    };
    sb.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => {
      load(session);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    if (!DEMO_MODE) await supabase().auth.signOut();
  };

  if (DEMO_MODE) {
    return <Ctx.Provider value={{ profile: DEMO_PROFILE, shopName: "Demo Tyres Ltd", isDemo: true, platformAdmin: false, platformTeam: false, signOut, can: permissions("superadmin") }}>{children}</Ctx.Provider>;
  }
  if (state.status === "loading") return <>{splash}</>;
  if (state.status === "out") return <>{login}</>;
  const profile = state.profile ?? { id: state.session.user.id, shop_id: null, email: state.session.user.email ?? null, full_name: null, role: "pending" as Role };
  // people who run PitFlow can open its own pages without belonging to a shop
  const needsShop = !((view === "admin" && state.platformAdmin) || (view === "management" && state.platformTeam));
  if (needsShop && (profile.role === "pending" || !profile.shop_id)) return <>{pending(profile, signOut, state.platformTeam)}</>;
  return <Ctx.Provider value={{ profile, shopName: state.shopName, isDemo: profile.shop_id === DEMO_SHOP_ID, platformAdmin: state.platformAdmin, platformTeam: state.platformTeam, signOut, can: permissions(profile.role) }}>{children}</Ctx.Provider>;
}
