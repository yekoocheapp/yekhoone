"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  acquireCameraStream,
  acquireMicStream,
  createVoiceDisguisePipeline,
  describeMediaDeviceError,
  getIceServers,
  type VoiceDisguisePipeline
} from "@/lib/neshasstWebRTC";
import type {
  NeshasstApprovalRecord,
  NeshasstMediaPolicy,
  NeshasstMinutes,
  NeshasstPrivacyMode,
  NeshasstRoleSlot
} from "@/lib/neshasstTypes";

export interface RoomParticipant {
  id: string;
  userId: string;
  fullName: string;
  roleSlot: NeshasstRoleSlot | string;
  roleLabel: string;
  isOnline: boolean;
  isMicOn: boolean;
  isCamOn: boolean;
  isScreenSharing: boolean;
  joinedAt: string;
  lastHeartbeatAt: string;
}

export interface RoomMessage {
  id: string;
  senderId: string;
  senderName: string;
  roleSlot: string;
  roleLabel: string;
  messageType: "text" | "image" | "document" | "system" | string;
  body: string;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentMime?: string | null;
  createdAt: string;
}

export interface RemoteStreamEntry {
  stream: MediaStream;
  trackVersion: number;
  connectionState: RTCPeerConnectionState;
  iceConnectionState: RTCIceConnectionState;
  localCandidates: number;
  remoteCandidates: number;
}

interface SyncSignal {
  id: string;
  fromUserId: string;
  signalType: string;
  payload: Record<string, unknown>;
}

interface UseNeshasstRoomOptions {
  sessionId: string;
  myUserId: string;
  initialMediaPolicy: NeshasstMediaPolicy;
  initialPrivacyMode: NeshasstPrivacyMode;
  initialMicOn: boolean;
  initialCamOn: boolean;
  selectedCameraId?: string;
  selectedMicId?: string;
  active: boolean;
}

export function useNeshasstRoom({
  sessionId,
  myUserId,
  initialMediaPolicy,
  initialPrivacyMode,
  initialMicOn,
  initialCamOn,
  selectedCameraId,
  selectedMicId,
  active
}: UseNeshasstRoomOptions) {
  const [mediaPolicy, setMediaPolicy] = useState<NeshasstMediaPolicy>(initialMediaPolicy);
  const [privacyMode, setPrivacyMode] = useState<NeshasstPrivacyMode>(initialPrivacyMode);
  const [roomStatus, setRoomStatus] = useState<string>("live");
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [isHost, setIsHost] = useState<boolean>(false);
  const [myRoleSlot, setMyRoleSlot] = useState<NeshasstRoleSlot>("buyer");

  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [minutes, setMinutes] = useState<NeshasstMinutes | null>(null);
  const [approvals, setApprovals] = useState<Array<NeshasstApprovalRecord & { roleLabel?: string }>>([]);

  const [localVideoStream, setLocalVideoStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, RemoteStreamEntry>>({});
  const [isMicOn, setIsMicOn] = useState<boolean>(initialMicOn);
  const [isCamOn, setIsCamOn] = useState<boolean>(
    initialMediaPolicy.allowVideo ? initialCamOn : false
  );
  const [isScreenSharing, setIsScreenSharing] = useState<boolean>(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [moduleDisabledReason, setModuleDisabledReason] = useState<string | null>(null);
  const moduleStoppedRef = useRef(false);

  const rawAudioStreamRef = useRef<MediaStream | null>(null);
  const rawVideoStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const disguisePipelineRef = useRef<VoiceDisguisePipeline | null>(null);
  const outgoingAudioTrackRef = useRef<MediaStreamTrack | null>(null);
  const outgoingVideoTrackRef = useRef<MediaStreamTrack | null>(null);

  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const iceBufferRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const makingOfferRef = useRef<Map<string, boolean>>(new Map());
  const ignoreOfferRef = useRef<Map<string, boolean>>(new Map());
  const candidateCountsRef = useRef<Map<string, { local: number; remote: number }>>(new Map());
  const iceRestartedRef = useRef<Set<string>>(new Set());
  const zeroCandidateWarnedRef = useRef(false);
  const mediaReadyRef = useRef<Promise<void>>(Promise.resolve());
  const trackVersionRef = useRef<Map<string, number>>(new Map());
  const isMicOnRef = useRef(isMicOn);
  const isCamOnRef = useRef(isCamOn);
  const isScreenSharingRef = useRef(isScreenSharing);
  const mediaPolicyRef = useRef(mediaPolicy);

  const resolveEffectiveState = useCallback((pc: RTCPeerConnection): RTCPeerConnectionState => {
    if (
      pc.connectionState === "connected" ||
      pc.iceConnectionState === "connected" ||
      pc.iceConnectionState === "completed"
    ) {
      return "connected";
    }
    if (pc.connectionState === "failed" || pc.iceConnectionState === "failed") {
      return "failed";
    }
    return pc.connectionState;
  }, []);

  const emitRemoteState = useCallback(
    (
      peerUserId: string,
      pc: RTCPeerConnection,
      remoteMediaStream: MediaStream,
      bumpVersion = false
    ) => {
      const counts = candidateCountsRef.current.get(peerUserId) || { local: 0, remote: 0 };
      const prevVer = trackVersionRef.current.get(peerUserId) || 0;
      const nextVer = bumpVersion ? prevVer + 1 : prevVer;
      trackVersionRef.current.set(peerUserId, nextVer);
      const nextStream = bumpVersion
        ? new MediaStream(remoteMediaStream.getTracks())
        : remoteMediaStream;

      setRemoteStreams((prev) => ({
        ...prev,
        [peerUserId]: {
          stream: nextStream,
          trackVersion: nextVer,
          connectionState: resolveEffectiveState(pc),
          iceConnectionState: pc.iceConnectionState,
          localCandidates: counts.local,
          remoteCandidates: counts.remote
        }
      }));
    },
    [resolveEffectiveState]
  );

  useEffect(() => {
    isMicOnRef.current = isMicOn;
  }, [isMicOn]);
  useEffect(() => {
    isCamOnRef.current = isCamOn;
  }, [isCamOn]);
  useEffect(() => {
    isScreenSharingRef.current = isScreenSharing;
  }, [isScreenSharing]);
  useEffect(() => {
    mediaPolicyRef.current = mediaPolicy;
  }, [mediaPolicy]);

  const sendSignal = useCallback(
    async (toUserId: string, signalType: string, payload: unknown) => {
      try {
        const res = await fetch(`/api/neshasst/${sessionId}/signal`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ toUserId, signalType, payload })
        });
        if (!res.ok) {
          if (res.status === 503) {
            const errData = (await res.json().catch(() => null)) as {
              code?: string;
              error?: string;
            } | null;
            if (errData?.code === "MODULE_DISABLED") {
              moduleStoppedRef.current = true;
              setModuleDisabledReason(
                errData.error ||
                  "سرویس اتاق نشست آنلاین توسط مدیریت سامانه موقتاً غیرفعال شده است."
              );
            }
          }
          console.warn("Neshasst signal failed:", signalType, res.status);
        }
      } catch (err) {
        console.warn("Neshasst signal network error:", signalType, err);
      }
    },
    [sessionId]
  );

  const cleanupPeer = useCallback((peerUserId: string) => {
    const pc = peersRef.current.get(peerUserId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.oniceconnectionstatechange = null;
      pc.onnegotiationneeded = null;
      pc.close();
      peersRef.current.delete(peerUserId);
    }
    iceBufferRef.current.delete(peerUserId);
    makingOfferRef.current.delete(peerUserId);
    ignoreOfferRef.current.delete(peerUserId);
    candidateCountsRef.current.delete(peerUserId);
    iceRestartedRef.current.delete(peerUserId);
    trackVersionRef.current.delete(peerUserId);
    setRemoteStreams((prev) => {
      if (!(peerUserId in prev)) return prev;
      const next = { ...prev };
      delete next[peerUserId];
      return next;
    });
  }, []);

  const replaceTrackOnAllPeers = useCallback(
    (kind: "audio" | "video", newTrack: MediaStreamTrack | null) => {
      peersRef.current.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === kind);
        if (sender) {
          void sender.replaceTrack(newTrack).catch(() => {});
        } else if (newTrack) {
          try {
            pc.addTrack(newTrack, new MediaStream([newTrack]));
          } catch {}
        }
      });
    },
    []
  );

  const stopDisguisePipeline = useCallback(() => {
    if (disguisePipelineRef.current) {
      disguisePipelineRef.current.cleanup();
      disguisePipelineRef.current = null;
    }
  }, []);

  const rebuildOutgoingAudio = useCallback(
    (shouldDisguise: boolean) => {
      const rawAudio = rawAudioStreamRef.current;
      stopDisguisePipeline();
      if (!rawAudio) {
        outgoingAudioTrackRef.current = null;
        replaceTrackOnAllPeers("audio", null);
        return;
      }

      if (shouldDisguise) {
        try {
          const pipe = createVoiceDisguisePipeline(rawAudio);
          disguisePipelineRef.current = pipe;
          const processedTrack = pipe.processedStream.getAudioTracks()[0] || null;
          if (processedTrack) {
            processedTrack.enabled = isMicOnRef.current;
            outgoingAudioTrackRef.current = processedTrack;
            replaceTrackOnAllPeers("audio", processedTrack);
            return;
          }
        } catch {
          // If AudioContext fails, mute instead of leaking real voice!
          setMediaNotice(
            "تغییر صدای زنده در مرورگر فعال نشد؛ برای حفظ محرمانگی، میکروفون موقتاً قطع شد."
          );
          rawAudio.getAudioTracks().forEach((t) => (t.enabled = false));
          setIsMicOn(false);
          outgoingAudioTrackRef.current = null;
          replaceTrackOnAllPeers("audio", null);
          return;
        }
      }

      const naturalTrack = rawAudio.getAudioTracks()[0] || null;
      if (naturalTrack) {
        naturalTrack.enabled = isMicOnRef.current;
      }
      outgoingAudioTrackRef.current = naturalTrack;
      replaceTrackOnAllPeers("audio", naturalTrack);
    },
    [replaceTrackOnAllPeers, stopDisguisePipeline]
  );

  const stopVideoTracks = useCallback(() => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (rawVideoStreamRef.current) {
      rawVideoStreamRef.current.getTracks().forEach((t) => t.stop());
      rawVideoStreamRef.current = null;
    }
    outgoingVideoTrackRef.current = null;
    setLocalVideoStream(null);
    setIsScreenSharing(false);
    setIsCamOn(false);
    replaceTrackOnAllPeers("video", null);
  }, [replaceTrackOnAllPeers]);

  const stopAllMedia = useCallback(() => {
    stopDisguisePipeline();
    stopVideoTracks();
    if (rawAudioStreamRef.current) {
      rawAudioStreamRef.current.getTracks().forEach((t) => t.stop());
      rawAudioStreamRef.current = null;
    }
    outgoingAudioTrackRef.current = null;
  }, [stopDisguisePipeline, stopVideoTracks]);

  const createOrGetPeer = useCallback(
    (peerUserId: string): RTCPeerConnection | null => {
      const existing = peersRef.current.get(peerUserId);
      if (existing) return existing;

      const PeerCtor =
        typeof window !== "undefined"
          ? window.RTCPeerConnection ||
            (window as unknown as { webkitRTCPeerConnection?: typeof RTCPeerConnection })
              .webkitRTCPeerConnection
          : undefined;

      if (typeof PeerCtor !== "function") {
        setMediaNotice(
          "افزونهٔ مرورگر شما (مانند گزینهٔ WebRTC Slayer در افزونهٔ Windscribe یا افزونه‌های مسدودکنندهٔ WebRTC) قابلیت تماس زنده را غیرفعال کرده است. لطفاً آن افزونه را برای این سایت غیرفعال کرده و صفحه را رفرش کنید."
        );
        return null;
      }

      let pc: RTCPeerConnection;
      try {
        pc = new PeerCtor({ iceServers: getIceServers() });
      } catch {
        setMediaNotice(
          "افزونهٔ مرورگر شما (مانند گزینهٔ WebRTC Slayer در افزونهٔ Windscribe یا افزونه‌های مسدودکنندهٔ WebRTC) قابلیت تماس زنده را غیرفعال کرده است. لطفاً آن افزونه را برای این سایت غیرفعال کرده و صفحه را رفرش کنید."
        );
        return null;
      }

      peersRef.current.set(peerUserId, pc);
      candidateCountsRef.current.set(peerUserId, { local: 0, remote: 0 });
      makingOfferRef.current.set(peerUserId, false);
      ignoreOfferRef.current.set(peerUserId, false);

      // Attach current outgoing audio & video tracks
      if (outgoingAudioTrackRef.current) {
        pc.addTrack(
          outgoingAudioTrackRef.current,
          new MediaStream([outgoingAudioTrackRef.current])
        );
      }
      if (outgoingVideoTrackRef.current && mediaPolicyRef.current.allowVideo) {
        pc.addTrack(
          outgoingVideoTrackRef.current,
          new MediaStream([outgoingVideoTrackRef.current])
        );
      }

      const remoteMediaStream = new MediaStream();
      emitRemoteState(peerUserId, pc, remoteMediaStream, false);

      // Only the designated offerer (myUserId < peerUserId) initiates offers in response to track changes.
      // This completely eliminates double-offer / ufrag mismatch collisions between PC and Android WebView.
      pc.onnegotiationneeded = async () => {
        if (myUserId > peerUserId) return;
        try {
          if (pc.signalingState !== "stable" || makingOfferRef.current.get(peerUserId)) return;
          makingOfferRef.current.set(peerUserId, true);
          const offer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: true
          });
          if (pc.signalingState !== "stable") return;
          await pc.setLocalDescription(offer);
          await new Promise<void>((resolve) => {
            if (pc.iceGatheringState === "complete") {
              resolve();
              return;
            }
            const timer = setTimeout(() => {
              pc.removeEventListener("icegatheringstatechange", onState);
              resolve();
            }, 1200);
            const onState = () => {
              if (pc.iceGatheringState === "complete") {
                clearTimeout(timer);
                pc.removeEventListener("icegatheringstatechange", onState);
                resolve();
              }
            };
            pc.addEventListener("icegatheringstatechange", onState);
          });
          if (pc.localDescription) {
            await sendSignal(peerUserId, "offer", pc.localDescription.toJSON());
          }
        } catch (err) {
          console.warn("Neshasst negotiationneeded error:", err);
        } finally {
          makingOfferRef.current.set(peerUserId, false);
        }
      };

      pc.ontrack = (ev) => {
        if (ev.streams && ev.streams[0]) {
          ev.streams[0].getTracks().forEach((t) => {
            if (!remoteMediaStream.getTracks().some((x) => x.id === t.id)) {
              remoteMediaStream.addTrack(t);
            }
          });
        } else if (ev.track) {
          if (!remoteMediaStream.getTracks().some((x) => x.id === ev.track.id)) {
            remoteMediaStream.addTrack(ev.track);
          }
        }
        emitRemoteState(peerUserId, pc, remoteMediaStream, true);
      };

      pc.onicecandidate = (ev) => {
        if (ev.candidate && ev.candidate.candidate) {
          const counts = candidateCountsRef.current.get(peerUserId) || { local: 0, remote: 0 };
          counts.local += 1;
          candidateCountsRef.current.set(peerUserId, counts);
          emitRemoteState(peerUserId, pc, remoteMediaStream, false);
          void sendSignal(peerUserId, "ice", ev.candidate.toJSON());
        } else if (!ev.candidate) {
          const counts = candidateCountsRef.current.get(peerUserId) || { local: 0, remote: 0 };
          if (counts.local === 0 && !zeroCandidateWarnedRef.current) {
            zeroCandidateWarnedRef.current = true;
            setMediaNotice(
              "مرورگر شما هیچ آدرس شبکه (ICE) برای اتصال صوتی/تصویری تولید نکرد! لطفاً افزونهٔ مسدودکنندهٔ WebRTC، VPN یا فایروال ویندوز را بررسی کنید."
            );
          }
        }
      };

      pc.onconnectionstatechange = () => {
        emitRemoteState(peerUserId, pc, remoteMediaStream, false);
      };

      pc.oniceconnectionstatechange = () => {
        emitRemoteState(peerUserId, pc, remoteMediaStream, false);
        if (
          pc.iceConnectionState === "failed" &&
          myUserId < peerUserId &&
          !iceRestartedRef.current.has(peerUserId)
        ) {
          iceRestartedRef.current.add(peerUserId);
          try {
            pc.restartIce();
          } catch {}
        }
      };

      return pc;
    },
    [sendSignal, emitRemoteState, myUserId]
  );

  const flushBufferedIce = useCallback(async (peerUserId: string, pc: RTCPeerConnection) => {
    const queued = iceBufferRef.current.get(peerUserId);
    if (!queued || queued.length === 0) return;
    iceBufferRef.current.delete(peerUserId);
    for (const c of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(c));
      } catch {}
    }
  }, []);

  // Initialize local media ONCE when joining room, resolving mediaReadyRef before signaling starts
  useEffect(() => {
    if (!active) return;
    let cancelled = false;

    let resolveReady: () => void = () => {};
    const readyPromise = new Promise<void>((resolve) => {
      resolveReady = resolve;
    });
    const safetyTimer = setTimeout(() => resolveReady(), 2500);
    mediaReadyRef.current = readyPromise;

    const initMedia = async () => {
      try {
        try {
          const aStream = await acquireMicStream(selectedMicId);
          if (cancelled) {
            aStream.getTracks().forEach((t) => t.stop());
            return;
          }
          rawAudioStreamRef.current = aStream;
          rebuildOutgoingAudio(mediaPolicyRef.current.disguiseVoice);
        } catch (err) {
          setMediaNotice(describeMediaDeviceError(err, "mic"));
          setIsMicOn(false);
        }

        if (mediaPolicyRef.current.allowVideo && initialCamOn) {
          try {
            const vStream = await acquireCameraStream(selectedCameraId);
            if (cancelled) {
              vStream.getTracks().forEach((t) => t.stop());
              return;
            }
            if (!mediaPolicyRef.current.allowVideo) {
              vStream.getTracks().forEach((t) => t.stop());
              return;
            }
            rawVideoStreamRef.current = vStream;
            const vTrack = vStream.getVideoTracks()[0] || null;
            if (vTrack) {
              outgoingVideoTrackRef.current = vTrack;
              setLocalVideoStream(new MediaStream([vTrack]));
              setIsCamOn(true);
              replaceTrackOnAllPeers("video", vTrack);
            }
          } catch (err) {
            setMediaNotice(describeMediaDeviceError(err, "camera"));
            setIsCamOn(false);
          }
        }
      } finally {
        clearTimeout(safetyTimer);
        resolveReady();
      }
    };

    void initMedia();

    const handleBeforeUnload = () => {
      try {
        navigator.sendBeacon?.(`/api/neshasst/${sessionId}/leave`);
      } catch {
        void fetch(`/api/neshasst/${sessionId}/leave`, { method: "POST", keepalive: true });
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    const peersMap = peersRef.current;
    return () => {
      cancelled = true;
      clearTimeout(safetyTimer);
      resolveReady();
      window.removeEventListener("beforeunload", handleBeforeUnload);
      Array.from(peersMap.keys()).forEach((pid) => cleanupPeer(pid));
      stopAllMedia();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, sessionId]);

  // Keep mic enabled state synced
  useEffect(() => {
    if (outgoingAudioTrackRef.current) {
      outgoingAudioTrackRef.current.enabled = isMicOn;
    }
    if (rawAudioStreamRef.current && !mediaPolicyRef.current.disguiseVoice) {
      rawAudioStreamRef.current.getAudioTracks().forEach((t) => (t.enabled = isMicOn));
    }
  }, [isMicOn]);

  // Sync loop: heartbeat + signaling + participants + messages + minutes + live privacy enforcement
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let inFlight = false;

    const handleSignals = async (signals: SyncSignal[]) => {
      for (const sig of signals) {
        const peerId = sig.fromUserId;
        if (!peerId || peerId === myUserId) continue;

        if (sig.signalType === "bye") {
          cleanupPeer(peerId);
          continue;
        }

        if (sig.signalType === "renegotiate") {
          cleanupPeer(peerId);
          if (myUserId < peerId) {
            const freshPc = createOrGetPeer(peerId);
            if (!freshPc) continue;
            try {
              makingOfferRef.current.set(peerId, true);
              const offer = await freshPc.createOffer({
                offerToReceiveAudio: true,
                offerToReceiveVideo: true
              });
              await freshPc.setLocalDescription(offer);
              if (freshPc.localDescription) {
                await sendSignal(peerId, "offer", freshPc.localDescription.toJSON());
              }
            } catch {
            } finally {
              makingOfferRef.current.set(peerId, false);
            }
          }
          continue;
        }

        const pc = createOrGetPeer(peerId);
        if (!pc) continue;
        const isPolite = myUserId > peerId;

        if (sig.signalType === "offer") {
          try {
            const offerCollision =
              Boolean(makingOfferRef.current.get(peerId)) || pc.signalingState !== "stable";
            const ignore = !isPolite && offerCollision;
            ignoreOfferRef.current.set(peerId, ignore);
            if (ignore) continue;

            if (offerCollision && isPolite) {
              await pc.setLocalDescription({ type: "rollback" }).catch(() => {});
            }

            await pc.setRemoteDescription(
              new RTCSessionDescription(sig.payload as unknown as RTCSessionDescriptionInit)
            );
            await flushBufferedIce(peerId, pc);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            // Brief wait so answer SDP embeds gathered ICE candidates reliably on Android WebView
            await new Promise<void>((resolve) => {
              if (pc.iceGatheringState === "complete") {
                resolve();
                return;
              }
              const timer = setTimeout(() => {
                pc.removeEventListener("icegatheringstatechange", onState);
                resolve();
              }, 1200);
              const onState = () => {
                if (pc.iceGatheringState === "complete") {
                  clearTimeout(timer);
                  pc.removeEventListener("icegatheringstatechange", onState);
                  resolve();
                }
              };
              pc.addEventListener("icegatheringstatechange", onState);
            });
            if (pc.localDescription) {
              await sendSignal(peerId, "answer", pc.localDescription.toJSON());
            }
          } catch (err) {
            console.warn("Neshasst offer handling error:", err);
          }
        } else if (sig.signalType === "answer") {
          try {
            if (pc.signalingState === "have-local-offer") {
              await pc.setRemoteDescription(
                new RTCSessionDescription(sig.payload as unknown as RTCSessionDescriptionInit)
              );
              await flushBufferedIce(peerId, pc);
            }
          } catch (err) {
            console.warn("Neshasst answer handling error:", err);
          }
        } else if (sig.signalType === "ice") {
          if (ignoreOfferRef.current.get(peerId)) continue;
          const counts = candidateCountsRef.current.get(peerId) || { local: 0, remote: 0 };
          counts.remote += 1;
          candidateCountsRef.current.set(peerId, counts);
          setRemoteStreams((prev) => {
            const cur = prev[peerId];
            if (!cur) return prev;
            return {
              ...prev,
              [peerId]: { ...cur, remoteCandidates: counts.remote }
            };
          });

          const candidate = sig.payload as unknown as RTCIceCandidateInit;
          if (pc.remoteDescription && pc.remoteDescription.type) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(candidate));
            } catch {}
          } else {
            const list = iceBufferRef.current.get(peerId) || [];
            list.push(candidate);
            iceBufferRef.current.set(peerId, list);
          }
        }
      }
    };

    const syncOnce = async () => {
      if (inFlight || cancelled || moduleStoppedRef.current) return;
      inFlight = true;
      try {
        const qs = new URLSearchParams({
          isMicOn: String(isMicOnRef.current),
          isCamOn: String(isCamOnRef.current && mediaPolicyRef.current.allowVideo),
          isScreenSharing: String(
            isScreenSharingRef.current && mediaPolicyRef.current.allowScreenShare
          )
        });
        const res = await fetch(`/api/neshasst/${sessionId}/sync?${qs.toString()}`, {
          cache: "no-store"
        });
        if (res.status === 503) {
          const errData = (await res.json().catch(() => null)) as {
            code?: string;
            error?: string;
          } | null;
          if (errData?.code === "MODULE_DISABLED") {
            moduleStoppedRef.current = true;
            cancelled = true;
            peersRef.current.forEach((_, pid) => cleanupPeer(pid));
            stopAllMedia();
            setModuleDisabledReason(
              errData.error ||
                "سرویس اتاق نشست آنلاین توسط مدیریت سامانه موقتاً غیرفعال شده است."
            );
            return;
          }
        }
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!data?.success || cancelled) return;

        const st = data.sessionState;
        if (st) {
          const prevPolicy = mediaPolicyRef.current;
          const nextPolicy: NeshasstMediaPolicy = st.mediaPolicy;

          setRoomStatus(st.status);
          setPrivacyMode(st.privacyMode);
          setIsLocked(Boolean(st.isLocked));
          setIsHost(Boolean(st.isHost));
          setMyRoleSlot(st.myRoleSlot);
          setMediaPolicy(nextPolicy);
          mediaPolicyRef.current = nextPolicy;

          // HARD LIVE PRIVACY ENFORCEMENT if host changed mode mid-call!
          if (!nextPolicy.allowVideo && prevPolicy.allowVideo) {
            stopVideoTracks();
            setMediaNotice("حالت محرمانگی تغییر کرد: تصویر خریدار و فروشنده غیرفعال شد.");
          }
          if (nextPolicy.disguiseVoice !== prevPolicy.disguiseVoice) {
            rebuildOutgoingAudio(nextPolicy.disguiseVoice);
            setMediaNotice(
              nextPolicy.disguiseVoice
                ? "حالت ناشناس فعال شد: تغییر صدای زنده روی میکروفون شما روشن است."
                : "تغییر صدای زنده غیرفعال شد و صدای شما به‌صورت طبیعی ارسال می‌شود."
            );
          }
        }

        const list: RoomParticipant[] = Array.isArray(data.participants)
          ? data.participants
          : [];
        setParticipants(list);
        if (Array.isArray(data.messages)) setMessages(data.messages);
        if (data.minutes) setMinutes(data.minutes);
        if (Array.isArray(data.approvals)) setApprovals(data.approvals);

        const onlinePeers = list.filter((p) => p.isOnline && p.userId !== myUserId);
        const onlineIds = new Set(onlinePeers.map((p) => p.userId));

        // Cleanup peers that went offline
        peersRef.current.forEach((_, pid) => {
          if (!onlineIds.has(pid)) cleanupPeer(pid);
        });

        // Wait for local mic/cam init (with 2.5s safety cap) so first SDP includes real tracks
        await mediaReadyRef.current;
        if (cancelled) return;

        // Deterministic Single-Offerer Handshake:
        // Creating the peer triggers `onnegotiationneeded` automatically once tracks exist.
        // We only send an explicit offer if `onnegotiationneeded` didn't already kick off within this tick.
        for (const p of onlinePeers) {
          if (!peersRef.current.has(p.userId) && myUserId < p.userId) {
            const pc = createOrGetPeer(p.userId);
            if (!pc) continue;
            const hasSenders = pc.getSenders().length > 0;
            if (!hasSenders && !makingOfferRef.current.get(p.userId)) {
              try {
                makingOfferRef.current.set(p.userId, true);
                const offer = await pc.createOffer({
                  offerToReceiveAudio: true,
                  offerToReceiveVideo: true
                });
                if (pc.signalingState === "stable") {
                  await pc.setLocalDescription(offer);
                  if (pc.localDescription) {
                    await sendSignal(p.userId, "offer", pc.localDescription.toJSON());
                  }
                }
              } catch {
              } finally {
                makingOfferRef.current.set(p.userId, false);
              }
            }
          }
        }

        if (Array.isArray(data.signals) && data.signals.length > 0) {
          await handleSignals(data.signals as SyncSignal[]);
        }
      } catch {
        // transient network hiccup; next tick recovers
      } finally {
        inFlight = false;
      }
    };

    void syncOnce();
    const timer = setInterval(() => void syncOnce(), 1200);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [
    active,
    sessionId,
    myUserId,
    cleanupPeer,
    createOrGetPeer,
    flushBufferedIce,
    sendSignal,
    stopVideoTracks,
    stopAllMedia,
    rebuildOutgoingAudio
  ]);

  const toggleMic = useCallback(() => {
    setIsMicOn((prev) => !prev);
  }, []);

  const toggleCam = useCallback(async () => {
    if (!mediaPolicyRef.current.allowVideo) {
      setMediaNotice("در این حالت محرمانگی، تصویر خریدار و فروشنده توسط میزبان قفل شده است.");
      return;
    }
    if (isCamOnRef.current && rawVideoStreamRef.current) {
      rawVideoStreamRef.current.getVideoTracks().forEach((t) => (t.enabled = false));
      setIsCamOn(false);
      return;
    }
    if (rawVideoStreamRef.current && rawVideoStreamRef.current.getVideoTracks().length > 0) {
      rawVideoStreamRef.current.getVideoTracks().forEach((t) => (t.enabled = true));
      setIsCamOn(true);
      return;
    }
    try {
      const vStream = await acquireCameraStream(selectedCameraId);
      if (!mediaPolicyRef.current.allowVideo) {
        vStream.getTracks().forEach((t) => t.stop());
        return;
      }
      rawVideoStreamRef.current = vStream;
      const vTrack = vStream.getVideoTracks()[0];
      if (vTrack) {
        outgoingVideoTrackRef.current = vTrack;
        setLocalVideoStream(new MediaStream([vTrack]));
        setIsCamOn(true);
        replaceTrackOnAllPeers("video", vTrack);
        // Renegotiate with peers if video wasn't present initially
        peersRef.current.forEach(async (pc, peerId) => {
          if (myUserId < peerId) {
            try {
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              await sendSignal(peerId, "offer", offer);
            } catch {}
          }
        });
      }
    } catch (err) {
      setMediaNotice(describeMediaDeviceError(err, "camera"));
    }
  }, [selectedCameraId, replaceTrackOnAllPeers, myUserId, sendSignal]);

  const switchCameraDevice = useCallback(
    async (deviceId: string) => {
      if (!mediaPolicyRef.current.allowVideo) return;
      try {
        if (rawVideoStreamRef.current) {
          rawVideoStreamRef.current.getTracks().forEach((t) => t.stop());
          rawVideoStreamRef.current = null;
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
        const vStream = await acquireCameraStream(deviceId);
        rawVideoStreamRef.current = vStream;
        const vTrack = vStream.getVideoTracks()[0];
        if (vTrack) {
          outgoingVideoTrackRef.current = vTrack;
          setLocalVideoStream(new MediaStream([vTrack]));
          setIsCamOn(true);
          replaceTrackOnAllPeers("video", vTrack);
        }
      } catch (err) {
        setMediaNotice(describeMediaDeviceError(err, "camera"));
      }
    },
    [replaceTrackOnAllPeers]
  );

  const switchMicDevice = useCallback(
    async (deviceId: string) => {
      try {
        if (rawAudioStreamRef.current) {
          rawAudioStreamRef.current.getTracks().forEach((t) => t.stop());
          rawAudioStreamRef.current = null;
          await new Promise((resolve) => setTimeout(resolve, 150));
        }
        const aStream = await acquireMicStream(deviceId);
        rawAudioStreamRef.current = aStream;
        rebuildOutgoingAudio(mediaPolicyRef.current.disguiseVoice);
      } catch (err) {
        setMediaNotice(describeMediaDeviceError(err, "mic"));
      }
    },
    [rebuildOutgoingAudio]
  );

  const toggleScreenShare = useCallback(async () => {
    if (!mediaPolicyRef.current.allowScreenShare) {
      setMediaNotice("اشتراک‌گذاری صفحه در حالت محرمانه برای خریدار و فروشنده غیرفعال است.");
      return;
    }

    if (isScreenSharingRef.current && screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setIsScreenSharing(false);
      const camTrack = rawVideoStreamRef.current?.getVideoTracks()[0] || null;
      outgoingVideoTrackRef.current = camTrack;
      setLocalVideoStream(camTrack ? new MediaStream([camTrack]) : null);
      replaceTrackOnAllPeers("video", camTrack);
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;

      screenStreamRef.current = displayStream;
      outgoingVideoTrackRef.current = screenTrack;
      setLocalVideoStream(new MediaStream([screenTrack]));
      setIsScreenSharing(true);
      replaceTrackOnAllPeers("video", screenTrack);

      screenTrack.onended = () => {
        screenStreamRef.current = null;
        setIsScreenSharing(false);
        const camTrack = rawVideoStreamRef.current?.getVideoTracks()[0] || null;
        outgoingVideoTrackRef.current = camTrack;
        setLocalVideoStream(camTrack ? new MediaStream([camTrack]) : null);
        replaceTrackOnAllPeers("video", camTrack);
      };
    } catch {
      // User cancelled share prompt
    }
  }, [replaceTrackOnAllPeers]);

  const reconnectPeer = useCallback(
    async (peerUserId: string) => {
      zeroCandidateWarnedRef.current = false;
      cleanupPeer(peerUserId);
      await sendSignal(peerUserId, "renegotiate", { at: Date.now() });
      if (myUserId < peerUserId) {
        const pc = createOrGetPeer(peerUserId);
        if (!pc) return;
        try {
          makingOfferRef.current.set(peerUserId, true);
          const offer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: true
          });
          await pc.setLocalDescription(offer);
          if (pc.localDescription) {
            await sendSignal(peerUserId, "offer", pc.localDescription.toJSON());
          }
        } catch {
        } finally {
          makingOfferRef.current.set(peerUserId, false);
        }
      }
    },
    [cleanupPeer, createOrGetPeer, myUserId, sendSignal]
  );

  const leaveRoom = useCallback(async () => {
    try {
      await fetch(`/api/neshasst/${sessionId}/leave`, { method: "POST" });
    } catch {}
    peersRef.current.forEach((_, pid) => cleanupPeer(pid));
    stopAllMedia();
  }, [sessionId, cleanupPeer, stopAllMedia]);

  return {
    mediaPolicy,
    privacyMode,
    roomStatus,
    isLocked,
    isHost,
    myRoleSlot,
    participants,
    messages,
    minutes,
    approvals,
    localVideoStream,
    remoteStreams,
    isMicOn,
    isCamOn,
    isScreenSharing,
    mediaNotice,
    moduleDisabledReason,
    setMediaNotice,
    toggleMic,
    toggleCam,
    switchCameraDevice,
    switchMicDevice,
    toggleScreenShare,
    reconnectPeer,
    leaveRoom
  };
}
