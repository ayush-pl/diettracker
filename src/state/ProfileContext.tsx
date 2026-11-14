import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { calculateTargets } from '../domain/energy';
import type { DailyTargets, Profile } from '../domain/types';
import { getProfile } from '../data/repos/profileRepo';

interface ProfileState {
  loading: boolean;
  profile: Profile | null;
  targets: DailyTargets | null;
  refresh: () => Promise<void>;
}

const Ctx = createContext<ProfileState | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setProfile(await getProfile(db));
    setLoading(false);
  }, [db]);

  useEffect(() => {
    let cancelled = false;
    getProfile(db).then((p) => {
      if (cancelled) return;
      setProfile(p);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [db]);

  const value = useMemo<ProfileState>(
    () => ({ loading, profile, targets: profile ? calculateTargets(profile) : null, refresh }),
    [loading, profile, refresh],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProfile(): ProfileState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useProfile must be used inside ProfileProvider');
  return v;
}

/** For screens that only render after onboarding. */
export function useRequiredProfile() {
  const { profile, targets, refresh } = useProfile();
  if (!profile || !targets) throw new Error('Profile not set up');
  return { profile, targets, refresh };
}
