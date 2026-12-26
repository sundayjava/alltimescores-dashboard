import { api } from "@/lib/api";

const BASE = "/platform/admin/game/quiz";

export interface QuizQuestion {
  id: number;
  text: string;
  right: string;
  wrong: string[];
  active: boolean;
  updatedAt: string;
}

export interface QuizQuestionInput {
  text: string;
  right: string;
  wrong: string[];
}

export interface QuizSlot {
  slot: number;
  /** Minutes after midnight UTC. */
  startMinute: number;
}

interface Wrapped<T> {
  success: boolean;
  data: T;
}

export async function getQuizQuestions(): Promise<QuizQuestion[]> {
  const { data } = await api.get<Wrapped<QuizQuestion[]>>(`${BASE}/questions`);
  return data.data;
}

export async function createQuizQuestion(payload: QuizQuestionInput): Promise<QuizQuestion> {
  const { data } = await api.post<Wrapped<QuizQuestion>>(`${BASE}/questions`, payload);
  return data.data;
}

export async function updateQuizQuestion(
  id: number,
  payload: Partial<QuizQuestionInput> & { active?: boolean }
): Promise<QuizQuestion> {
  const { data } = await api.patch<Wrapped<QuizQuestion>>(`${BASE}/questions/${id}`, payload);
  return data.data;
}

export async function removeQuizQuestion(id: number): Promise<QuizQuestion> {
  const { data } = await api.delete<Wrapped<QuizQuestion>>(`${BASE}/questions/${id}`);
  return data.data;
}

export async function getQuizSlots(): Promise<QuizSlot[]> {
  const { data } = await api.get<Wrapped<QuizSlot[]>>(`${BASE}/slots`);
  return data.data;
}

export async function saveQuizSlots(slots: QuizSlot[]): Promise<QuizSlot[]> {
  const { data } = await api.put<Wrapped<QuizSlot[]>>(`${BASE}/slots`, { slots });
  return data.data;
}
