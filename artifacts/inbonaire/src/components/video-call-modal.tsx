import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, Volume2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type CallType = 'video' | 'audio';
export type CallState = 'calling' | 'incoming' | 'connected' | 'ended';

interface Props {
  callState: CallState;
  callType: CallType;
  localUserId: number;
  remoteUserId: number;
  remoteName: string;
  remoteAvatar?: string;
  onHangup: () => void;
  onAccept?: () => void;
  onReject?: () => void;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isMuted: boolean;
  isVideoOff: boolean;
  onToggleMute: () => void;
  onToggleVideo: () => void;
}

export function VideoCallModal({
  callState,
  callType,
  remoteName,
  remoteAvatar,
  onHangup,
  onAccept,
  onReject,
  localStream,
  remoteStream,
  isMuted,
  isVideoOff,
  onToggleMute,
  onToggleVideo,
}: Props) {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  const statusLabel =
    callState === 'calling' ? 'Calling…' :
    callState === 'incoming' ? 'Incoming call' :
    callState === 'connected' ? 'Connected' :
    'Call ended';

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="relative w-full max-w-sm mx-4 bg-gray-900 rounded-3xl overflow-hidden shadow-2xl">
        {callType === 'video' && callState === 'connected' && remoteStream ? (
          <div className="relative aspect-[9/16] bg-black">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
            {localStream && !isVideoOff && (
              <div className="absolute top-4 right-4 w-24 h-32 rounded-xl overflow-hidden border-2 border-white/20 shadow-lg">
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 px-6 bg-gradient-to-b from-gray-800 to-gray-900 min-h-[400px]">
            <div className="relative mb-6">
              <Avatar className="h-24 w-24 ring-4 ring-white/20">
                <AvatarImage src={remoteAvatar} />
                <AvatarFallback className="text-2xl font-bold bg-primary/20 text-white">
                  {remoteName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              {callState === 'connected' && (
                <span className="absolute -bottom-1 -right-1 h-5 w-5 bg-green-500 rounded-full border-2 border-gray-900" />
              )}
            </div>
            <h2 className="text-xl font-bold text-white mb-1">{remoteName}</h2>
            <p className="text-sm text-white/60 mb-2">{statusLabel}</p>
            {callState === 'calling' && (
              <div className="flex gap-1 mt-1">
                <span className="w-1.5 h-1.5 bg-white/40 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 bg-white/40 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 bg-white/40 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            )}
            {callState === 'connected' && callType === 'audio' && (
              <div className="flex items-center gap-2 mt-2 text-white/40">
                <Volume2 className="h-4 w-4" />
                <span className="text-xs">Audio call</span>
              </div>
            )}
          </div>
        )}

        <div className={cn(
          "flex items-center justify-center gap-4 p-6",
          callType === 'video' && callState === 'connected' && remoteStream
            ? "absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent"
            : "bg-gray-900"
        )}>
          {callState === 'incoming' ? (
            <>
              <Button
                onClick={onReject}
                size="icon"
                className="h-14 w-14 rounded-full bg-red-500 hover:bg-red-600 shadow-lg"
              >
                <PhoneOff className="h-6 w-6 text-white" />
              </Button>
              <Button
                onClick={onAccept}
                size="icon"
                className="h-14 w-14 rounded-full bg-green-500 hover:bg-green-600 shadow-lg"
              >
                <Phone className="h-6 w-6 text-white" />
              </Button>
            </>
          ) : (
            <>
              <Button
                onClick={onToggleMute}
                size="icon"
                variant="ghost"
                className={cn(
                  "h-12 w-12 rounded-full border border-white/20",
                  isMuted ? "bg-red-500/20 text-red-400" : "bg-white/10 text-white hover:bg-white/20"
                )}
              >
                {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </Button>

              {callType === 'video' && (
                <Button
                  onClick={onToggleVideo}
                  size="icon"
                  variant="ghost"
                  className={cn(
                    "h-12 w-12 rounded-full border border-white/20",
                    isVideoOff ? "bg-red-500/20 text-red-400" : "bg-white/10 text-white hover:bg-white/20"
                  )}
                >
                  {isVideoOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
                </Button>
              )}

              <Button
                onClick={onHangup}
                size="icon"
                className="h-14 w-14 rounded-full bg-red-500 hover:bg-red-600 shadow-lg"
              >
                <PhoneOff className="h-6 w-6 text-white" />
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
