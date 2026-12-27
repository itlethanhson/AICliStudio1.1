export interface CodexConversation {
  id: string;
  title: string;
  updatedAt: number;
}

export interface CodexPage {
  conversations: CodexConversation[];
  nextCursor: string | null;
}
