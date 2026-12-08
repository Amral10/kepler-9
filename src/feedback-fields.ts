export const feedbackCategories = {
  bug: 'Problema no jogo',
  suggestion: 'Sugestão de melhoria ou recurso',
  other: 'Outro comentário',
};

export const feedbackLimits = {
  subject: 120,
  message: 3000,
  email: 254,
};

export interface FeedbackEntry {
  id: string;
  category: keyof typeof feedbackCategories;
  subject: string;
  message: string;
  email: string | null;
  createdAt: string;
}
