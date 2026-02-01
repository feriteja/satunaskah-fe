export interface Collaborator {
  id: string;
  name: string;
  role: string;
  avatar?: string;
}

export interface Document {
  id: string;
  title: string;
  updated_at: string;
  snippet?: string;
  is_owner?: boolean;
  collab?: Collaborator[];
}
