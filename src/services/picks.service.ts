import { api } from "@/lib/api";

const BASE = "/platform/admin/game/picks";

export interface PickMatch {
  fixtureId: number;
  leagueName: string | null;
  kickoff: string;
  home: { id: number; name: string };
  away: { id: number; name: string };
}

export interface DailyPick extends PickMatch {
  leagueId: number;
  /** ADMIN (chosen here) or AUTO (the biggest leagues, picked by the server when nobody chose). */
  source: "ADMIN" | "AUTO";
  position: number;
  /** How many players have already chosen this match: it cannot be removed once anyone has. */
  guesses: number;
}

export interface PicksDay {
  day: string;
  picks: DailyPick[];
  candidates: (PickMatch & { leagueId: number })[];
  max: number;
}

interface Wrapped<T> {
  success: boolean;
  data: T;
}

export async function getPicksDay(day: string): Promise<PicksDay> {
  const { data } = await api.get<Wrapped<PicksDay>>(`${BASE}/${day}`);
  return data.data;
}

export async function savePicks(day: string, fixtureIds: number[]): Promise<PicksDay> {
  const { data } = await api.put<Wrapped<PicksDay>>(`${BASE}/${day}`, { fixtureIds });
  return data.data;
}
