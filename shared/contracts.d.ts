export interface Person {
  id: string;
  name: string;
}
export interface User extends Person {
  email: string;
  bio: string;
}
export interface Session {
  user: User;
  accessToken: string;
  refreshToken?: string;
}
export interface Chat extends Person {
  userId: string;
  lastMessage: string;
  timestamp: string;
  unreadCount: number;
  isOnline: boolean;
}
export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  timestamp: string;
  content?: string | undefined;
  likedBy: string[];
  imageUrl?: string | undefined;
  voiceMessageUrl?: string | undefined;
}
