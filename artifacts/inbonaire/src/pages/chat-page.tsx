import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useLocation } from 'wouter';
import { sanitizePlainText } from '@/lib/sanitize';
import { parseContentViolationError } from '@/lib/content-moderation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  MessageCircle,
  Search,
  MoreVertical,
  Send,
  Smile,
  ArrowLeft,
  Plus,
  X,
  CheckCheck,
  Check,
  WifiOff,
  Store,
  Mic,
  Play,
  Pause,
  Trash2,
  BellOff,
  Flag,
  ImagePlus,
  PhoneCall,
  Video,
} from 'lucide-react';
import { VideoCallModal, type CallType, type CallState } from '@/components/video-call-modal';
import { useAuth } from '@/hooks/use-auth';
import { useFriends } from '@/hooks/use-friends';
import { useLanguage } from '@/hooks/use-language';
import { useWebSocket } from '@/hooks/use-websocket';
import { cn } from '@/lib/utils';
import { format, isToday, isYesterday, isSameDay } from 'date-fns';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface APIMessage {
  id: number;
  senderId: number;
  recipientId: number;
  content: string;
  isRead: boolean;
  createdAt: string;
  senderName?: string;
  recipientName?: string;
  recipientDisplayName?: string;
  businessName?: string;
  messageType?: string;
  fileUrl?: string;
  fileSize?: number;
  fileType?: string;
  metadata?: any;
}

interface ChatMessage {
  id: number | string;
  text: string;
  sender: 'me' | 'other';
  timestamp: Date;
  messageType: string;
  isRead: boolean;
  failed: boolean;
  notDelivered?: boolean;
  fileUrl?: string;
  duration?: number;
  metadata?: any;
}

interface ConversationChat {
  id: number;
  recipientId: number;
  name: string;
  avatar: string;
  lastMessage: string;
  timestamp: Date;
  unread: number;
  online: boolean;
  type: 'friend' | 'business' | 'group';
}

function formatMsgTime(date: Date) {
  if (isToday(date)) return format(date, 'HH:mm');
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'dd MMM');
}

function formatDaySeparator(date: Date) {
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'MMMM d, yyyy');
}

const stickerCategories = [
  { name: 'Smileys', icon: '😀', emojis: ['😀', '😂', '🤣', '😍', '🥰', '😎', '🤩', '😢', '😤', '🤯', '😅', '🤔', '😴', '🥳', '😇'] },
  { name: 'Animals', icon: '🐶', emojis: ['🐶', '🐱', '🦁', '🐸', '🦋', '🐠', '🦜', '🐢', '🦩', '🐾', '🦊', '🐼', '🐨', '🦋', '🦅'] },
  { name: 'Food', icon: '🍕', emojis: ['🍕', '🍔', '🌮', '🍣', '🍩', '🍦', '🥑', '🍍', '🥥', '🍹', '☕', '🧁', '🍰', '🥗', '🌯'] },
  { name: 'Hearts', icon: '❤️', emojis: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💕', '💖', '💗', '💓', '💞', '💝', '❣️'] },
  { name: 'Hands', icon: '👋', emojis: ['👋', '👍', '👎', '🤝', '✌️', '🤞', '💪', '👏', '🙌', '🤙', '🫶', '🤜', '🫵', '👌', '🤌'] },
];

function VoiceMessageBubble({ fileUrl, duration, isMe, failed, notDelivered }: {
  fileUrl: string;
  duration: number;
  isMe: boolean;
  failed?: boolean;
  notDelivered?: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [ended, setEnded] = useState(false);
  const animFrameRef = useRef<number>(0);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      cancelAnimationFrame(animFrameRef.current);
    } else {
      if (ended) {
        audio.currentTime = 0;
        setEnded(false);
      }
      audio.play().then(() => {
        setPlaying(true);
        const tick = () => {
          if (audio.duration) {
            setProgress((audio.currentTime / audio.duration) * 100);
            setCurrentTime(audio.currentTime);
          }
          if (!audio.paused) animFrameRef.current = requestAnimationFrame(tick);
        };
        tick();
      }).catch(() => {});
    }
  }, [playing, ended]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onEnded = () => { setPlaying(false); setProgress(100); setEnded(true); };
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('ended', onEnded);
      cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  const displayDuration = duration || 0;
  const displayTime = playing ? currentTime : (ended ? displayDuration : (currentTime > 0 ? currentTime : displayDuration));
  const mins = Math.floor(displayTime / 60);
  const secs = Math.floor(displayTime % 60);

  return (
    <div
      className={cn(
        "flex items-center gap-3 px-4 py-3 rounded-2xl shadow-sm min-w-[200px]",
        isMe
          ? (failed || notDelivered)
            ? "bg-primary/40 text-primary-foreground rounded-br-sm opacity-70"
            : "bg-primary text-primary-foreground rounded-br-sm"
          : "bg-card text-foreground border rounded-bl-sm"
      )}
    >
      <audio ref={audioRef} src={fileUrl} preload="metadata" />
      <button
        onClick={togglePlay}
        className={cn(
          "h-8 w-8 rounded-full flex items-center justify-center shrink-0 transition-colors",
          isMe ? "bg-primary-foreground/20 hover:bg-primary-foreground/30" : "bg-primary/10 hover:bg-primary/20"
        )}
      >
        {playing ? (
          <Pause className={cn("h-4 w-4", isMe ? "text-primary-foreground" : "text-primary")} />
        ) : (
          <Play className={cn("h-4 w-4 ml-0.5", isMe ? "text-primary-foreground" : "text-primary")} />
        )}
      </button>
      <div className="flex-1 min-w-0">
        <div className="relative h-1.5 bg-current/20 rounded-full overflow-hidden">
          <div
            className={cn("absolute left-0 top-0 h-full rounded-full transition-all", isMe ? "bg-primary-foreground/60" : "bg-primary/60")}
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className={cn("text-[10px] mt-1 block tabular-nums", isMe ? "text-primary-foreground/70" : "text-muted-foreground")}>
          {mins}:{secs.toString().padStart(2, '0')}
        </span>
      </div>
      <Mic className={cn("h-3.5 w-3.5 shrink-0", isMe ? "text-primary-foreground/50" : "text-muted-foreground/50")} />
    </div>
  );
}

// ─── MODULE-LEVEL COMPONENTS ─────────────────────────────────────────────────
// Defined outside ChatPage so React sees a stable component identity on every
// render. If any of these were defined *inside* ChatPage, every parent state
// change (including typing a character) would create a new function reference,
// causing React to unmount + remount the component and dismiss the keyboard.

interface MessageInputProps {
  selectedChat: number | null;
  onSendText: (content: string) => void;
  sendIsPending: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

function MessageInput({ selectedChat, onSendText, sendIsPending, inputRef }: MessageInputProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const { sendMessage: wsSendMessage, isConnected: wsIsConnected } = useWebSocket();
  const [message, setMessage] = useState('');
  const [stickerPickerOpen, setStickerPickerOpen] = useState(false);
  const [activeStickerCategory, setActiveStickerCategory] = useState('Smileys');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordingMimeTypeRef = useRef<string>('audio/webm');
  const imageInputRef = useRef<HTMLInputElement>(null);
  const isTypingRef = useRef(false);
  const typingDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sendImageMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('recipientId', String(selectedChat));
      const res = await fetch('/api/messages/image', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to send image');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages'] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to send image', variant: 'destructive' });
    },
  });

  const handleTypingInput = (value: string) => {
    setMessage(value);
    if (!wsIsConnected || selectedChat == null || !user) return;
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      wsSendMessage({ type: 'TYPING_START', data: { recipientId: selectedChat, senderId: user.id, senderName: user.fullName || user.username } });
    }
    if (typingDebounceRef.current) clearTimeout(typingDebounceRef.current);
    typingDebounceRef.current = setTimeout(() => {
      isTypingRef.current = false;
      wsSendMessage({ type: 'TYPING_STOP', data: { recipientId: selectedChat, senderId: user.id } });
    }, 2000);
  };

  const sendVoiceMessageMutation = useMutation({
    mutationFn: async (data: { audio: Blob; recipientId: number; duration: number }) => {
      const mimeType = data.audio.type || 'audio/webm';
      const extMap: Record<string, string> = { 'audio/webm': '.webm', 'audio/mp4': '.mp4', 'audio/ogg': '.ogg', 'audio/webm;codecs=opus': '.webm' };
      const ext = extMap[mimeType] || '.webm';
      const formData = new FormData();
      formData.append('audio', data.audio, `voice${ext}`);
      formData.append('recipientId', String(data.recipientId));
      formData.append('duration', String(data.duration));
      const res = await fetch('/api/messages/voice', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to send voice message');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages'] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to send voice message', variant: 'destructive' });
    },
  });

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stream.getTracks().forEach(t => t.stop());
        mediaRecorderRef.current.stop();
      }
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    };
  }, []);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const mimeType = mimeTypes.find(t => MediaRecorder.isTypeSupported(t)) || '';
      const options = mimeType ? { mimeType } : undefined;
      recordingMimeTypeRef.current = mimeType || 'audio/webm';
      const mediaRecorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      setRecordingDuration(0);
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      mediaRecorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        if (recordingTimerRef.current) {
          clearInterval(recordingTimerRef.current);
          recordingTimerRef.current = null;
        }
      };
      mediaRecorder.start(100);
      setIsRecording(true);
      let seconds = 0;
      recordingTimerRef.current = setInterval(() => {
        seconds += 1;
        setRecordingDuration(seconds);
      }, 1000);
    } catch {
      toast({ title: 'Microphone access denied', description: 'Please allow microphone access to send voice messages.', variant: 'destructive' });
    }
  }, [toast]);

  const stopRecordingAndSend = useCallback(() => {
    const mediaRecorder = mediaRecorderRef.current;
    if (!mediaRecorder || mediaRecorder.state === 'inactive') return;
    const duration = recordingDuration;
    mediaRecorder.onstop = () => {
      mediaRecorder.stream.getTracks().forEach(t => t.stop());
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      const audioBlob = new Blob(audioChunksRef.current, { type: recordingMimeTypeRef.current });
      if (audioBlob.size > 0 && selectedChat != null && duration >= 1) {
        sendVoiceMessageMutation.mutate({ audio: audioBlob, recipientId: selectedChat, duration });
      }
    };
    mediaRecorder.stop();
    setIsRecording(false);
    setRecordingDuration(0);
  }, [recordingDuration, selectedChat, sendVoiceMessageMutation]);

  const cancelRecording = useCallback(() => {
    const mediaRecorder = mediaRecorderRef.current;
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stream.getTracks().forEach(t => t.stop());
      mediaRecorder.stop();
    }
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    audioChunksRef.current = [];
    setIsRecording(false);
    setRecordingDuration(0);
  }, []);

  const handleSend = () => {
    if (!message.trim() || selectedChat == null) return;
    onSendText(message.trim());
    setMessage('');
  };

  const handleSendSticker = (emoji: string) => {
    if (selectedChat == null) return;
    onSendText(emoji);
    setStickerPickerOpen(false);
  };

  return (
    <div className="px-4 py-3 border-t bg-background">
      <div className="flex items-end gap-2">
        <Popover open={stickerPickerOpen} onOpenChange={setStickerPickerOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={cn("h-9 w-9 rounded-full shrink-0 transition-colors", stickerPickerOpen && "bg-primary/10 text-primary")}
            >
              <Smile className="h-5 w-5" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-0 rounded-2xl shadow-xl" side="top" align="start">
            <div className="flex gap-0.5 p-2 border-b bg-muted/30">
              {stickerCategories.map((cat) => (
                <button
                  key={cat.name}
                  className={cn(
                    "flex-1 flex items-center justify-center p-2 rounded-lg text-lg transition-colors",
                    activeStickerCategory === cat.name ? "bg-background shadow-sm" : "hover:bg-muted"
                  )}
                  onClick={() => setActiveStickerCategory(cat.name)}
                  title={cat.name}
                >
                  {cat.icon}
                </button>
              ))}
            </div>
            <div className="p-3 grid grid-cols-5 gap-1">
              {stickerCategories
                .find((cat) => cat.name === activeStickerCategory)
                ?.emojis.map((emoji) => (
                  <button
                    key={emoji}
                    className="text-2xl h-10 w-10 flex items-center justify-center rounded-xl hover:bg-muted transition-colors"
                    onClick={() => handleSendSticker(emoji)}
                  >
                    {emoji}
                  </button>
                ))}
            </div>
          </PopoverContent>
        </Popover>

        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 rounded-full shrink-0 transition-colors"
          onClick={() => imageInputRef.current?.click()}
          disabled={selectedChat == null || sendImageMutation.isPending}
          title="Send image"
        >
          <ImagePlus className="h-5 w-5" />
        </Button>
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file && selectedChat != null) {
              sendImageMutation.mutate(file);
              e.target.value = '';
            }
          }}
        />

        <div className="flex-1 relative">
          <Input
            ref={inputRef}
            placeholder="Type a message…"
            value={message}
            onChange={(e) => handleTypingInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            className="rounded-2xl pr-4 bg-muted/50 border-0 focus-visible:ring-1 focus-visible:ring-primary/50 min-h-[40px]"
            disabled={selectedChat == null}
          />
        </div>

        {isRecording ? (
          <div className="flex items-center gap-2">
            <Button
              onClick={cancelRecording}
              size="icon"
              variant="ghost"
              className="h-9 w-9 rounded-full shrink-0 text-destructive hover:bg-destructive/10"
              title="Cancel recording"
            >
              <X className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-2 px-3 py-1.5 bg-destructive/10 rounded-full">
              <span className="h-2 w-2 bg-destructive rounded-full animate-pulse" />
              <span className="text-xs font-medium text-destructive tabular-nums">
                {Math.floor(recordingDuration / 60).toString().padStart(2, '0')}:{(recordingDuration % 60).toString().padStart(2, '0')}
              </span>
            </div>
            <Button
              onClick={stopRecordingAndSend}
              size="icon"
              className="h-9 w-9 rounded-full shrink-0 bg-primary hover:bg-primary/90 shadow-md"
              title="Send voice message"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        ) : message.trim() ? (
          <Button
            onClick={handleSend}
            disabled={sendIsPending || selectedChat == null}
            size="icon"
            className="h-9 w-9 rounded-full shrink-0 bg-primary hover:bg-primary/90 shadow-md transition-all scale-100"
          >
            <Send className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            onClick={startRecording}
            disabled={selectedChat == null || sendVoiceMessageMutation.isPending}
            size="icon"
            className={cn(
              "h-9 w-9 rounded-full shrink-0 transition-all",
              sendVoiceMessageMutation.isPending ? "bg-muted text-muted-foreground" : "bg-primary hover:bg-primary/90 shadow-md"
            )}
            title="Record voice message"
          >
            <Mic className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}

interface ChatSidebarProps {
  totalUnread: number;
  messagesLoading: boolean;
  chats: ConversationChat[];
  selectedChat: number | null;
  onChatSelect: (id: number) => void;
  onNavigate: (path: string) => void;
  onNewChat: () => void;
}

function ChatSidebar({ totalUnread, messagesLoading, chats, selectedChat, onChatSelect, onNavigate, onNewChat }: ChatSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const filteredChats = chats.filter(chat =>
    chat.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="px-5 pt-5 pb-3 border-b">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight">Messages</h1>
            {totalUnread > 0 && (
              <Badge className="bg-primary text-primary-foreground text-xs h-5 px-1.5 rounded-full">
                {totalUnread}
              </Badge>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-full bg-primary/10 hover:bg-primary/20 text-primary"
            onClick={onNewChat}
            title="New conversation"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Search conversations…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 pr-9 h-9 bg-muted/50 border-0 focus-visible:ring-1 rounded-xl text-sm"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <ScrollArea className="flex-1">
        {messagesLoading ? (
          <div className="space-y-1 p-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-3 p-3 rounded-xl">
                <div className="h-12 w-12 rounded-full bg-muted animate-pulse shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-28 bg-muted animate-pulse rounded" />
                  <div className="h-3 w-40 bg-muted animate-pulse rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredChats.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
            <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <MessageCircle className="h-8 w-8 text-primary" />
            </div>
            <p className="font-semibold text-base mb-1">
              {searchQuery ? 'No results found' : 'No conversations yet'}
            </p>
            <p className="text-sm text-muted-foreground">
              {searchQuery ? 'Try a different name' : 'Start chatting with your friends or businesses'}
            </p>
            {!searchQuery && (
              <Button
                size="sm"
                className="mt-4 rounded-full"
                onClick={onNewChat}
              >
                <Plus className="h-4 w-4 mr-1.5" /> New Chat
              </Button>
            )}
          </div>
        ) : (
          <div className="p-2 space-y-0.5">
            {filteredChats.map((chat) => {
              const isActive = selectedChat === chat.recipientId;
              return (
                <button
                  key={chat.id}
                  onClick={() => onChatSelect(chat.recipientId)}
                  className={cn(
                    "w-full flex items-center gap-3 p-3 rounded-xl text-left transition-all duration-150",
                    isActive ? "bg-primary/10" : "hover:bg-muted/70"
                  )}
                >
                  <div className="relative shrink-0">
                    <Avatar className="h-12 w-12 ring-2 ring-background">
                      <AvatarImage src={chat.avatar} />
                      <AvatarFallback className={cn(
                        "font-semibold text-sm",
                        chat.type === 'business' ? "bg-orange-100 text-orange-700" : "bg-primary/10 text-primary"
                      )}>
                        {chat.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    {chat.online && (
                      <span className="absolute bottom-0 right-0 h-3.5 w-3.5 bg-green-500 border-2 border-background rounded-full" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={cn("font-semibold text-sm truncate", chat.unread > 0 && "text-foreground")}>
                          {chat.name}
                        </span>
                        {chat.type === 'business' && (
                          <Store className="h-3 w-3 text-orange-500 shrink-0" />
                        )}
                      </div>
                      <span className={cn(
                        "text-xs shrink-0",
                        chat.unread > 0 ? "text-primary font-medium" : "text-muted-foreground"
                      )}>
                        {formatMsgTime(chat.timestamp)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <p className={cn(
                        "text-xs truncate",
                        chat.unread > 0 ? "text-foreground font-medium" : "text-muted-foreground"
                      )}>
                        {chat.lastMessage}
                      </p>
                      {chat.unread > 0 && (
                        <span className="shrink-0 h-5 min-w-5 px-1.5 bg-primary text-primary-foreground text-[10px] font-bold rounded-full flex items-center justify-center">
                          {chat.unread > 99 ? '99+' : chat.unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}

interface ChatViewProps {
  currentChat: ConversationChat | undefined;
  selectedChat: number | null;
  onBack: () => void;
  currentMessages: ChatMessage[];
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  onClearChat: () => void;
  onMute: () => void;
  onReport: () => void;
  onNavigate: (path: string) => void;
  onNewChat: () => void;
  typingUser?: { name: string } | null;
  onStartVoiceCall?: () => void;
  onStartVideoCall?: () => void;
}

function ChatView({ currentChat, selectedChat, onBack, currentMessages, messagesEndRef, onClearChat, onMute, onReport, onNavigate, onNewChat, typingUser, onStartVoiceCall, onStartVideoCall }: ChatViewProps) {
  if (!currentChat && !selectedChat) {
    return (
      <div className="hidden md:flex flex-col items-center justify-center h-full bg-muted/20 text-center px-8">
        <div className="h-24 w-24 rounded-full bg-primary/10 flex items-center justify-center mb-5">
          <MessageCircle className="h-12 w-12 text-primary" />
        </div>
        <h2 className="text-xl font-bold mb-2">Your Messages</h2>
        <p className="text-muted-foreground text-sm max-w-xs">
          Select a conversation from the list to start chatting, or find new people to connect with.
        </p>
        <Button
          className="mt-6 rounded-full px-6"
          onClick={onNewChat}
        >
          <Plus className="h-4 w-4 mr-2" />
          Start New Chat
        </Button>
      </div>
    );
  }

  if (!currentChat && selectedChat) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex items-center gap-3 px-4 py-3 border-b bg-background">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-full md:hidden"
            onClick={onBack}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <Avatar className="h-9 w-9">
            <AvatarFallback>?</AvatarFallback>
          </Avatar>
          <div>
            <p className="font-semibold text-sm">New conversation</p>
            <p className="text-xs text-muted-foreground">Send your first message</p>
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center bg-muted/20">
          <div className="text-center px-6">
            <MessageCircle className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No messages yet. Say hello!</p>
          </div>
        </div>
      </div>
    );
  }

  const messagesWithSeparators: Array<{ type: 'separator'; label: string } | { type: 'message'; msg: typeof currentMessages[0] }> = [];
  let lastDate: Date | null = null;
  currentMessages.forEach(msg => {
    if (!lastDate || !isSameDay(lastDate, msg.timestamp)) {
      messagesWithSeparators.push({ type: 'separator', label: formatDaySeparator(msg.timestamp) });
      lastDate = msg.timestamp;
    }
    messagesWithSeparators.push({ type: 'message', msg });
  });

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="flex items-center justify-between px-4 py-3 border-b bg-background/95 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-full md:hidden shrink-0"
            onClick={onBack}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <button
            className="flex items-center gap-3 group"
            onClick={() => {
              if (!currentChat) return;
              if (currentChat.type === 'friend') onNavigate(`/profile/${currentChat.recipientId}`);
              else onNavigate(`/search?q=${encodeURIComponent(currentChat.name)}`);
            }}
          >
            <div className="relative">
              <Avatar className="h-10 w-10 ring-2 ring-background">
                <AvatarImage src={currentChat!.avatar} />
                <AvatarFallback className={cn(
                  "font-semibold text-sm",
                  currentChat!.type === 'business' ? "bg-orange-100 text-orange-700" : "bg-primary/10 text-primary"
                )}>
                  {currentChat!.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              {currentChat!.online && (
                <span className="absolute bottom-0 right-0 h-3 w-3 bg-green-500 border-2 border-background rounded-full" />
              )}
            </div>
            <div className="text-left">
              <div className="flex items-center gap-1.5">
                <p className="font-semibold text-sm group-hover:text-primary transition-colors">
                  {currentChat!.name}
                </p>
                {currentChat!.type === 'business' && (
                  <Store className="h-3.5 w-3.5 text-orange-500" />
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {currentChat!.online ? (
                  <span className="text-green-500 font-medium">Online</span>
                ) : (
                  'Tap to view profile'
                )}
              </p>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1">
          {currentChat?.type === 'friend' && (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full"
                onClick={onStartVoiceCall}
                title="Voice call"
              >
                <PhoneCall className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full"
                onClick={onStartVideoCall}
                title="Video call"
              >
                <Video className="h-4 w-4" />
              </Button>
            </>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full"
                title="Chat options"
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem
                onClick={onClearChat}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Clear chat
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onMute}>
                <BellOff className="h-4 w-4 mr-2" />
                Mute conversation
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onReport}>
                <Flag className="h-4 w-4 mr-2" />
                Report user
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <ScrollArea className="flex-1 px-4 py-2" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, hsl(var(--muted)) 1px, transparent 0)', backgroundSize: '24px 24px', backgroundRepeat: 'repeat' }}>
        {currentMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full py-16 text-center">
            <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <MessageCircle className="h-8 w-8 text-primary" />
            </div>
            <p className="font-semibold mb-1">No messages yet</p>
            <p className="text-sm text-muted-foreground">Be the first to say hello! 👋</p>
          </div>
        ) : (
          <div className="space-y-1 py-2">
            {messagesWithSeparators.map((item, idx) => {
              if (item.type === 'separator') {
                return (
                  <div key={`sep-${idx}`} className="flex items-center gap-3 my-4">
                    <div className="flex-1 h-px bg-border" />
                    <span className="text-xs text-muted-foreground font-medium bg-background px-2 rounded-full border shrink-0">
                      {item.label}
                    </span>
                    <div className="flex-1 h-px bg-border" />
                  </div>
                );
              }
              const msg = item.msg;
              const isMe = msg.sender === 'me';
              const isEmoji = msg.messageType === 'TEXT' && msg.text.length <= 8 && /^\p{Emoji_Presentation}(\u200d\p{Emoji_Presentation})*$/u.test(msg.text);
              const isVoice = msg.messageType === 'VOICE' && msg.fileUrl;
              const isImage = msg.messageType === 'IMAGE' && msg.fileUrl;

              return (
                <div
                  key={msg.id}
                  className={cn("flex items-end gap-2", isMe ? "justify-end" : "justify-start")}
                >
                  {!isMe && (
                    <Avatar className="h-7 w-7 shrink-0 mb-1">
                      <AvatarImage src={currentChat!.avatar} />
                      <AvatarFallback className="text-[10px] font-semibold bg-primary/10 text-primary">
                        {currentChat!.name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  )}
                  <div className={cn("flex flex-col gap-0.5 max-w-[75%] sm:max-w-[65%]", isMe ? "items-end" : "items-start")}>
                    {isVoice ? (
                      <VoiceMessageBubble
                        fileUrl={msg.fileUrl!}
                        duration={msg.duration || 0}
                        isMe={isMe}
                        failed={msg.failed}
                        notDelivered={msg.notDelivered}
                      />
                    ) : isImage ? (
                      <div className={cn(
                        "overflow-hidden rounded-2xl shadow-sm",
                        isMe ? "rounded-br-sm" : "rounded-bl-sm",
                        (msg.failed || msg.notDelivered) && "opacity-70"
                      )}>
                        <img
                          src={msg.fileUrl!}
                          alt="Image message"
                          className="max-w-[240px] max-h-[320px] object-cover cursor-pointer"
                          onClick={() => window.open(msg.fileUrl!, '_blank')}
                          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                        />
                      </div>
                    ) : (
                      <div
                        className={cn(
                          "rounded-2xl text-sm leading-relaxed shadow-sm overflow-hidden",
                          isEmoji ? "bg-transparent shadow-none px-1 py-0.5 text-3xl" : isMe
                            ? (msg.failed || msg.notDelivered)
                              ? "bg-primary/40 text-primary-foreground rounded-br-sm opacity-70"
                              : "bg-primary text-primary-foreground rounded-br-sm"
                            : "bg-card text-foreground border rounded-bl-sm"
                        )}
                      >
                        <div className={cn(!isEmoji && "px-4 py-2.5")}>
                          {sanitizePlainText(msg.text)}
                        </div>
                        {msg.metadata?.illustration?.type === 'welcome_business' && (
                          <div className="mx-3 mb-3 mt-1 rounded-xl overflow-hidden border border-emerald-200 dark:border-emerald-800/50 bg-gradient-to-b from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30">
                            <div className="px-3 py-2 border-b border-emerald-200 dark:border-emerald-800/50">
                              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wide">
                                {msg.metadata.illustration.title}
                              </p>
                            </div>
                            <div className="divide-y divide-emerald-100 dark:divide-emerald-900/40">
                              {(msg.metadata.illustration.steps as Array<{ icon: string; title: string; desc: string }>).map((step) => {
                                const iconMap: Record<string, string> = {
                                  search: '🔍',
                                  message: '💬',
                                  star: '⭐',
                                  support: '🤝',
                                };
                                return (
                                  <div key={step.title} className="flex items-start gap-2.5 px-3 py-2">
                                    <span className="text-base leading-none mt-0.5 shrink-0">{iconMap[step.icon] ?? '✅'}</span>
                                    <div>
                                      <p className="text-[11px] font-semibold text-foreground leading-tight">{step.title}</p>
                                      <p className="text-[10px] text-muted-foreground leading-snug mt-0.5">{step.desc}</p>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    <div className={cn("flex items-center gap-1", isMe ? "flex-row-reverse" : "flex-row")}>
                      <span className="text-[10px] text-muted-foreground">
                        {format(msg.timestamp, 'HH:mm')}
                      </span>
                      {isMe && !msg.failed && !msg.notDelivered && (
                        msg.isRead
                          ? <CheckCheck className="h-3 w-3 text-primary" />
                          : <Check className="h-3 w-3 text-muted-foreground" />
                      )}
                      {isMe && (msg.failed || msg.notDelivered) && (
                        <span className="text-[10px] text-destructive font-medium">Not delivered</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            {typingUser && (
              <div className="flex items-center gap-2 px-3 pb-1">
                <div className="flex gap-1 items-center bg-muted/60 rounded-2xl rounded-bl-sm px-3 py-2">
                  <span className="text-xs text-muted-foreground italic">{typingUser.name} is typing</span>
                  <span className="flex gap-0.5">
                    <span className="w-1 h-1 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1 h-1 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1 h-1 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: '300ms' }} />
                  </span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </ScrollArea>
    </div>
  );
}

// ─── NEW CHAT DIALOG ──────────────────────────────────────────────────────────

interface NewChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  friends: any[];
  onSelectFriend: (friendId: number) => void;
  onNavigate: (path: string) => void;
}

function NewChatDialog({ open, onOpenChange, friends, onSelectFriend, onNavigate }: NewChatDialogProps) {
  const [search, setSearch] = useState('');
  const filtered = (friends || []).filter((f: any) =>
    (f.fullName || '').toLowerCase().includes(search.toLowerCase()) ||
    (f.username || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-end sm:items-center justify-center",
        !open && "pointer-events-none"
      )}
    >
      {open && (
        <div
          className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          onClick={() => onOpenChange(false)}
        />
      )}
      <div
        className={cn(
          "relative z-10 w-full max-w-sm bg-background rounded-t-2xl sm:rounded-2xl shadow-2xl transition-all duration-200",
          open ? "translate-y-0 opacity-100" : "translate-y-full sm:translate-y-4 opacity-0"
        )}
      >
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b">
          <h2 className="font-bold text-base">New Conversation</h2>
          <button
            onClick={() => onOpenChange(false)}
            className="h-7 w-7 rounded-full bg-muted flex items-center justify-center hover:bg-muted/80"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="px-4 py-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              autoFocus
              placeholder="Search friends…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 bg-muted/50 border-0 rounded-xl text-sm focus-visible:ring-1"
            />
          </div>
        </div>

        <ScrollArea className="max-h-72 px-2 pb-4">
          {filtered.length === 0 ? (
            <div className="py-8 text-center">
              <MessageCircle className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                {search ? 'No friends match your search' : 'No friends yet'}
              </p>
              {!search && (
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3 rounded-full"
                  onClick={() => { onOpenChange(false); onNavigate('/my-people?from=/chat'); }}
                >
                  <Plus className="h-3.5 w-3.5 mr-1.5" /> Add Friends
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-0.5">
              {filtered.map((friend: any) => (
                <button
                  key={friend.id}
                  onClick={() => { onSelectFriend(friend.id); onOpenChange(false); }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-muted/70 text-left transition-colors"
                >
                  <div className="relative shrink-0">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={friend.profilePicture} />
                      <AvatarFallback className="bg-primary/10 text-primary font-semibold text-sm">
                        {(friend.fullName || friend.username || '?').slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    {friend.isOnline && (
                      <span className="absolute bottom-0 right-0 h-3 w-3 bg-green-500 border-2 border-background rounded-full" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{friend.fullName || friend.username}</p>
                    <p className="text-xs text-muted-foreground truncate">@{friend.username}</p>
                  </div>
                  {friend.isOnline && (
                    <Badge variant="secondary" className="text-[10px] shrink-0">Online</Badge>
                  )}
                </button>
              ))}
            </div>
          )}
        </ScrollArea>
      </div>
    </div>
  );
}

// ─── CHAT PAGE ────────────────────────────────────────────────────────────────

export default function ChatPage() {
  const [location, navigate] = useLocation();
  const { user } = useAuth();
  const { friends } = useFriends();
  const { t } = useLanguage();
  const { toast } = useToast();
  const { connectionStatus, subscribe, sendMessage, isConnected } = useWebSocket();
  const [selectedChat, setSelectedChat] = useState<number | null>(null);
  const [showList, setShowList] = useState(true);
  const [showNewChat, setShowNewChat] = useState(false);
  const [markedAsReadIds, setMarkedAsReadIds] = React.useState<Set<number>>(new Set());
  const [typingUser, setTypingUser] = React.useState<{ name: string } | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [callState, setCallState] = React.useState<CallState | 'idle'>('idle');
  const [callType, setCallType] = React.useState<CallType>('audio');
  const [callPartnerId, setCallPartnerId] = React.useState<number | null>(null);
  const [localStream, setLocalStream] = React.useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = React.useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = React.useState(false);
  const [isVideoOff, setIsVideoOff] = React.useState(false);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const incomingOfferRef = useRef<RTCSessionDescriptionInit | null>(null);
  const incomingCallInfoRef = useRef<{ fromUserId: number; callType: CallType; fromName: string; fromAvatar?: string } | null>(null);
  const callPartnerIdRef = useRef<number | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const callStateRef = useRef<CallState | 'idle'>('idle');
  const pendingIceCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  React.useEffect(() => { callPartnerIdRef.current = callPartnerId; }, [callPartnerId]);
  React.useEffect(() => { localStreamRef.current = localStream; }, [localStream]);
  React.useEffect(() => { callStateRef.current = callState; }, [callState]);

  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];

  const drainPendingCandidates = React.useCallback(async () => {
    const pc = peerConnectionRef.current;
    if (!pc || !pc.remoteDescription) return;
    const candidates = pendingIceCandidatesRef.current.splice(0);
    for (const c of candidates) {
      try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch { /* ignore stale */ }
    }
  }, []);

  const cleanupCall = React.useCallback((notifyPartnerId?: number | null) => {
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    pendingIceCandidatesRef.current = [];
    const s = localStreamRef.current;
    if (s) { s.getTracks().forEach(t => t.stop()); }
    setLocalStream(null);
    setRemoteStream(null);
    if (notifyPartnerId != null) {
      sendMessage({ type: 'CALL_HANGUP', targetUserId: notifyPartnerId });
    }
    setCallState('idle');
    setCallPartnerId(null);
    setIsMuted(false);
    setIsVideoOff(false);
    incomingOfferRef.current = null;
    incomingCallInfoRef.current = null;
  }, [sendMessage]);

  const createPeerConnection = React.useCallback((partnerId: number) => {
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
    }
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendMessage({ type: 'CALL_ICE_CANDIDATE', targetUserId: partnerId, candidate: event.candidate });
      }
    };
    pc.ontrack = (event) => {
      setRemoteStream(event.streams[0] ?? null);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        cleanupCall(null);
      }
    };
    peerConnectionRef.current = pc;
    return pc;
  }, [sendMessage, cleanupCall]);

  const startCall = React.useCallback(async (partnerId: number, type: CallType) => {
    if (callStateRef.current !== 'idle') return;
    setCallType(type);
    setCallPartnerId(partnerId);
    setCallState('calling');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: type === 'video', audio: true });
      setLocalStream(stream);
      const pc = createPeerConnection(partnerId);
      stream.getTracks().forEach(track => pc.addTrack(track, stream));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sendMessage({
        type: 'CALL_OFFER',
        targetUserId: partnerId,
        sdp: offer,
        callType: type,
        fromName: (user as any)?.fullName || (user as any)?.username || 'Someone',
        fromAvatar: (user as any)?.profilePicture || null,
      });
    } catch {
      toast({ title: 'Call failed', description: 'Could not access your microphone or camera.', variant: 'destructive' });
      cleanupCall(null);
    }
  }, [createPeerConnection, sendMessage, user, toast, cleanupCall]);

  const acceptCall = React.useCallback(async () => {
    const info = incomingCallInfoRef.current;
    const offer = incomingOfferRef.current;
    if (!info || !offer) return;
    const partnerId = info.fromUserId;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: callType === 'video', audio: true });
      setLocalStream(stream);
      const pc = createPeerConnection(partnerId);
      stream.getTracks().forEach(track => pc.addTrack(track, stream));
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      await drainPendingCandidates();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      sendMessage({ type: 'CALL_ANSWER', targetUserId: partnerId, sdp: answer });
      setCallState('connected');
    } catch {
      toast({ title: 'Call failed', description: 'Could not access your microphone or camera.', variant: 'destructive' });
      sendMessage({ type: 'CALL_REJECT', targetUserId: partnerId });
      cleanupCall(null);
    }
  }, [callType, createPeerConnection, sendMessage, toast, cleanupCall, drainPendingCandidates]);

  const rejectCall = React.useCallback(() => {
    const partnerId = callPartnerIdRef.current;
    if (partnerId != null) sendMessage({ type: 'CALL_REJECT', targetUserId: partnerId });
    cleanupCall(null);
  }, [sendMessage, cleanupCall]);

  const hangup = React.useCallback(() => {
    cleanupCall(callPartnerIdRef.current);
  }, [cleanupCall]);

  const toggleMute = React.useCallback(() => {
    const s = localStreamRef.current;
    if (s) {
      const track = s.getAudioTracks()[0];
      if (track) { track.enabled = !track.enabled; setIsMuted(!track.enabled); }
    }
  }, []);

  const toggleVideo = React.useCallback(() => {
    const s = localStreamRef.current;
    if (s) {
      const track = s.getVideoTracks()[0];
      if (track) { track.enabled = !track.enabled; setIsVideoOff(!track.enabled); }
    }
  }, []);

  React.useEffect(() => {
    const unsubOffer = subscribe('CALL_OFFER', (msg: any) => {
      const fromId = typeof msg.fromUserId === 'number' ? msg.fromUserId : null;
      if (!fromId) return;
      if (callStateRef.current !== 'idle') {
        sendMessage({ type: 'CALL_REJECT', targetUserId: fromId });
        return;
      }
      incomingOfferRef.current = msg.sdp;
      incomingCallInfoRef.current = {
        fromUserId: fromId,
        callType: msg.callType || 'audio',
        fromName: msg.fromName || 'Someone',
        fromAvatar: msg.fromAvatar,
      };
      setCallPartnerId(fromId);
      setCallType(msg.callType || 'audio');
      setCallState('incoming');
    });
    const unsubAnswer = subscribe('CALL_ANSWER', async (msg: any) => {
      const fromId = typeof msg.fromUserId === 'number' ? msg.fromUserId : null;
      if (fromId !== callPartnerIdRef.current) return;
      if (peerConnectionRef.current && msg.sdp) {
        try {
          await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          await drainPendingCandidates();
          setCallState('connected');
        } catch { /* ignore race conditions */ }
      }
    });
    const unsubIce = subscribe('CALL_ICE_CANDIDATE', async (msg: any) => {
      const fromId = typeof msg.fromUserId === 'number' ? msg.fromUserId : null;
      if (fromId !== callPartnerIdRef.current) return;
      if (!msg.candidate) return;
      const pc = peerConnectionRef.current;
      if (pc && pc.remoteDescription) {
        try { await pc.addIceCandidate(new RTCIceCandidate(msg.candidate)); } catch { /* ignore */ }
      } else {
        pendingIceCandidatesRef.current.push(msg.candidate);
      }
    });
    const unsubHangup = subscribe('CALL_HANGUP', (msg: any) => {
      const fromId = typeof msg.fromUserId === 'number' ? msg.fromUserId : null;
      if (fromId !== callPartnerIdRef.current) return;
      if (callStateRef.current !== 'idle') {
        cleanupCall(null);
        setCallState('ended' as any);
        setTimeout(() => setCallState('idle'), 1500);
      }
    });
    const unsubReject = subscribe('CALL_REJECT', (msg: any) => {
      const fromId = typeof msg.fromUserId === 'number' ? msg.fromUserId : null;
      if (fromId !== callPartnerIdRef.current) return;
      if (callStateRef.current === 'calling') {
        cleanupCall(null);
        toast({ title: 'Call declined', description: 'The other person declined your call.' });
      }
    });
    return () => { unsubOffer(); unsubAnswer(); unsubIce(); unsubHangup(); unsubReject(); };
  }, [subscribe, sendMessage, cleanupCall, toast, drainPendingCandidates]);

  const { data: messagesData, isLoading: messagesLoading } = useQuery<APIMessage[]>({
    queryKey: ['/api/messages'],
    enabled: !!user,
    refetchInterval: 10000,
  });

  React.useEffect(() => {
    if (isConnected && user?.id) {
      sendMessage({ type: 'USER_IDENTIFY', userId: user.id });
    }
  }, [isConnected, user?.id, sendMessage]);

  React.useEffect(() => {
    const unsubscribe = subscribe('NEW_MESSAGE', () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages'] });
    });
    return unsubscribe;
  }, [subscribe]);

  React.useEffect(() => {
    const unsubTyping = subscribe('TYPING_START', (msg: any) => {
      const senderId = msg.data?.senderId ?? msg.senderId;
      if (senderId !== selectedChat) return;
      const name = msg.data?.senderName ?? 'Someone';
      setTypingUser({ name });
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => setTypingUser(null), 3000);
    });
    const unsubStop = subscribe('TYPING_STOP', (msg: any) => {
      const senderId = msg.data?.senderId ?? msg.senderId;
      if (senderId !== selectedChat) return;
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      setTypingUser(null);
    });
    return () => { unsubTyping(); unsubStop(); };
  }, [subscribe, selectedChat]);

  React.useEffect(() => {
    const handleFocus = () => {
      if (!selectedChat || !messagesData || !Array.isArray(messagesData)) return;
      const unreadIds = messagesData
        .filter((msg: APIMessage) => msg.senderId === selectedChat && !msg.isRead && !markedAsReadIds.has(msg.id))
        .map((msg: APIMessage) => msg.id);
      if (unreadIds.length > 0) {
        setMarkedAsReadIds(prev => { const s = new Set(prev); unreadIds.forEach(id => s.add(id)); return s; });
        markReadBatchMutation.mutate(unreadIds);
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [selectedChat, messagesData, markedAsReadIds]);

  const recipientIds = React.useMemo(() => {
    if (!selectedChat) return '';
    return String(selectedChat);
  }, [selectedChat]);

  const { data: presenceData } = useQuery<Record<string, boolean>>({
    queryKey: ['/api/users/presence', recipientIds],
    queryFn: async () => {
      if (!recipientIds) return {};
      const res = await fetch(`/api/users/presence?ids=${recipientIds}`);
      if (!res.ok) return {};
      return res.json();
    },
    enabled: !!selectedChat && !!user,
    refetchInterval: 30000,
  });

  const isRecipientOnline = React.useMemo(() => {
    if (!selectedChat || !presenceData) return null;
    return presenceData[selectedChat] ?? null;
  }, [selectedChat, presenceData]);

  const [notDeliveredMessageIds, setNotDeliveredMessageIds] = React.useState<Set<number>>(new Set());

  const sendMessageMutation = useMutation({
    mutationFn: async (data: { content: string; recipientId: number }) => {
      return await apiRequest('POST', '/api/messages', data);
    },
    onMutate: () => {
      return { recipientOffline: isRecipientOnline === false };
    },
    onSuccess: async (response, _vars, context) => {
      await queryClient.invalidateQueries({ queryKey: ['/api/messages'] });
      if (context?.recipientOffline) {
        try {
          const data = await response.json();
          const msgId = data?.message?.id ?? data?.id;
          if (msgId) {
            setNotDeliveredMessageIds(prev => new Set(prev).add(msgId));
          }
        } catch {
        }
      }
    },
    onError: (_error: Error, vars) => {
      const violation = parseContentViolationError(_error);
      if (violation.isContentViolation) {
        toast({
          title: "Message not sent",
          description: violation.message,
          variant: "destructive",
        });
        return;
      }
      const failedItem = {
        id: `failed-${Date.now()}-${Math.random()}`,
        text: vars.content,
        recipientId: vars.recipientId,
        timestamp: new Date(),
      };
      setFailedMessageItems(prev => [...prev, failedItem]);
    },
  });

  const markReadBatchMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      return await apiRequest('POST', '/api/messages/read-batch', { ids });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages'] });
    },
  });

  const chats: ConversationChat[] = React.useMemo(() => {
    if (!messagesData || !Array.isArray(messagesData) || !user) return [];
    const conversationMap = new Map<number, ConversationChat & { unreadCount: number }>();
    messagesData.forEach((msg: APIMessage) => {
      const partnerId = msg.senderId === user.id ? msg.recipientId : msg.senderId;
      const partnerName = msg.senderId === user.id
        ? (msg.recipientName || msg.recipientDisplayName || msg.businessName || `User #${partnerId}`)
        : (msg.senderName || msg.businessName || `User #${partnerId}`);
      const existing = conversationMap.get(partnerId);
      const msgDate = new Date(msg.createdAt);
      const isUnread = !msg.isRead && msg.senderId !== user.id;
      if (!existing) {
        conversationMap.set(partnerId, {
          id: partnerId,
          recipientId: partnerId,
          name: partnerName,
          avatar: msg.senderId === user.id ? ((msg as any).recipientProfilePicture || '') : ((msg as any).senderProfilePicture || ''),
          lastMessage: msg.content,
          timestamp: msgDate,
          unread: isUnread ? 1 : 0,
          unreadCount: isUnread ? 1 : 0,
          online: false,
          type: msg.businessName ? 'business' : 'friend',
        });
      } else {
        if (msgDate > existing.timestamp) {
          existing.lastMessage = msg.content;
          existing.timestamp = msgDate;
          if (partnerName && partnerName !== `User #${partnerId}`) existing.name = partnerName;
        }
        if (isUnread) { existing.unreadCount++; existing.unread = existing.unreadCount; }
      }
    });
    return Array.from(conversationMap.values())
      .map(({ unreadCount, ...chat }) => chat)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }, [messagesData, user]);

  const [failedMessageItems, setFailedMessageItems] = React.useState<Array<{ id: string; text: string; recipientId: number; timestamp: Date }>>([]);

  const currentMessages = React.useMemo(() => {
    if (!selectedChat || !user) return [];
    const serverMessages = (!messagesData || !Array.isArray(messagesData)) ? [] : (() => {
      const currentChat = chats.find(chat => chat.recipientId === selectedChat);
      const isGroup = currentChat?.type === 'group';
      return messagesData
        .filter((msg: APIMessage) => {
          if (isGroup) return msg.recipientId === selectedChat && msg.messageType === 'GROUP';
          return (msg.senderId === selectedChat && msg.recipientId === user.id) ||
                 (msg.recipientId === selectedChat && msg.senderId === user.id);
        })
        .map((msg: APIMessage): ChatMessage => ({
          id: msg.id,
          text: msg.content,
          sender: msg.senderId === user.id ? 'me' : 'other',
          timestamp: new Date(msg.createdAt),
          messageType: msg.messageType || 'TEXT',
          isRead: msg.isRead,
          failed: false,
          notDelivered: notDeliveredMessageIds.has(msg.id),
          fileUrl: msg.fileUrl || undefined,
          duration: msg.metadata?.duration || undefined,
          metadata: msg.metadata || undefined,
        }));
    })();
    const failedItems: ChatMessage[] = failedMessageItems
      .filter(f => f.recipientId === selectedChat)
      .map(f => ({
        id: f.id,
        text: f.text,
        sender: 'me' as const,
        timestamp: f.timestamp,
        messageType: 'TEXT',
        isRead: false,
        failed: true,
        notDelivered: true,
      }));
    return [...serverMessages, ...failedItems]
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }, [messagesData, selectedChat, user, chats, failedMessageItems, notDeliveredMessageIds]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentMessages]);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const userId = params.get('userId');
    if (userId) {
      const userIdNum = parseInt(userId, 10);
      setSelectedChat(userIdNum);
      setShowList(false);
    }
  }, [location]);

  React.useEffect(() => {
    if (selectedChat && messagesData && Array.isArray(messagesData)) {
      const unreadIds = messagesData
        .filter((msg: APIMessage) => msg.senderId === selectedChat && !msg.isRead && !markedAsReadIds.has(msg.id))
        .map((msg: APIMessage) => msg.id);
      if (unreadIds.length > 0) {
        setMarkedAsReadIds(prev => { const s = new Set(prev); unreadIds.forEach(id => s.add(id)); return s; });
        markReadBatchMutation.mutate(unreadIds);
      }
    }
  }, [selectedChat, messagesData]);

  const handleChatSelect = (chatId: number) => {
    setSelectedChat(chatId);
    setShowList(false);
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const handleSendText = (content: string) => {
    if (!content.trim() || selectedChat == null) return;
    sendMessageMutation.mutate({ content: content.trim(), recipientId: selectedChat });
  };

  const currentChat = chats.find(chat => chat.recipientId === selectedChat);
  const totalUnread = chats.reduce((sum, c) => sum + c.unread, 0);

  const clearChatMutation = useMutation({
    mutationFn: async (recipientId: number) => {
      return await apiRequest('DELETE', `/api/messages/conversation/${recipientId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages'] });
      toast({ title: 'Chat cleared', description: 'Conversation history has been cleared.' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to clear chat history.', variant: 'destructive' });
    },
  });

  const callPartnerChat = chats.find(c => c.recipientId === callPartnerId);
  const callRemoteName = callPartnerChat?.name ?? incomingCallInfoRef.current?.fromName ?? 'Unknown';
  const callRemoteAvatar = callPartnerChat?.avatar ?? incomingCallInfoRef.current?.fromAvatar;

  return (
    <div className="flex flex-col bg-background pb-nav-safe" style={{ height: 'calc(100dvh - 60px - var(--bottom-nav-height, 4rem))' }}>
      {callState !== 'idle' && (
        <VideoCallModal
          callState={callState as CallState}
          callType={callType}
          localUserId={user?.id ?? 0}
          remoteUserId={callPartnerId ?? 0}
          remoteName={callRemoteName}
          remoteAvatar={callRemoteAvatar}
          localStream={localStream}
          remoteStream={remoteStream}
          isMuted={isMuted}
          isVideoOff={isVideoOff}
          onHangup={hangup}
          onAccept={acceptCall}
          onReject={rejectCall}
          onToggleMute={toggleMute}
          onToggleVideo={toggleVideo}
        />
      )}
      {(connectionStatus === 'disconnected' || connectionStatus === 'error') && (
        <div className="flex items-center justify-center gap-2 bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 text-xs py-2 px-4 border-b border-amber-200 dark:border-amber-800">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>Connection lost — messages may be delayed. Reconnecting…</span>
        </div>
      )}

      <NewChatDialog
        open={showNewChat}
        onOpenChange={setShowNewChat}
        friends={friends as any[]}
        onSelectFriend={(id) => handleChatSelect(id)}
        onNavigate={navigate}
      />

      <div className="flex flex-1 min-h-0 max-w-6xl w-full mx-auto">
        <div className={cn(
          "flex-none border-r",
          "w-full md:w-[320px] lg:w-[360px]",
          !showList ? "hidden md:flex md:flex-col" : "flex flex-col"
        )}>
          <ChatSidebar
            totalUnread={totalUnread}
            messagesLoading={messagesLoading}
            chats={chats}
            selectedChat={selectedChat}
            onChatSelect={handleChatSelect}
            onNavigate={navigate}
            onNewChat={() => setShowNewChat(true)}
          />
        </div>

        <div className={cn(
          "flex-1 min-w-0 flex flex-col",
          showList && !selectedChat ? "hidden md:flex md:flex-col" : "flex flex-col"
        )}>
          <div className="flex-1 min-h-0">
            <ChatView
              currentChat={currentChat}
              selectedChat={selectedChat}
              onBack={() => { setSelectedChat(null); setShowList(true); }}
              currentMessages={currentMessages}
              messagesEndRef={messagesEndRef}
              onClearChat={() => { if (selectedChat != null) clearChatMutation.mutate(selectedChat); }}
              onMute={() => toast({ title: 'Conversation muted', description: 'You will no longer receive notifications from this chat.' })}
              onReport={() => toast({ title: 'User reported', description: 'Thank you for your report. We will review this conversation.' })}
              onNavigate={navigate}
              onNewChat={() => setShowNewChat(true)}
              typingUser={typingUser}
              onStartVoiceCall={() => selectedChat != null && startCall(selectedChat, 'audio')}
              onStartVideoCall={() => selectedChat != null && startCall(selectedChat, 'video')}
            />
          </div>
          {selectedChat !== null && (
            <MessageInput
              selectedChat={selectedChat}
              onSendText={handleSendText}
              sendIsPending={sendMessageMutation.isPending}
              inputRef={inputRef}
            />
          )}
        </div>
      </div>
    </div>
  );
}
