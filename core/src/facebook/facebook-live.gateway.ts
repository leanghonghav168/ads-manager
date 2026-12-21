import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { JwtPayload } from '../auth/auth.dto.js';

export interface LiveWatcherHandlers {
  onWatchPost: (postId: number) => void;
  onUnwatchPost: (postId: number) => void;
  onWatchLive: (settingId: number | undefined, liveVideoId: string) => void;
  onUnwatchLive: (settingId: number | undefined, liveVideoId: string) => void;
}

@Injectable()
@WebSocketGateway({
  namespace: '/facebook',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class FacebookLiveGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(FacebookLiveGateway.name);

  @WebSocketServer()
  server?: Server;

  private handlers?: LiveWatcherHandlers;
  private readonly clientRooms = new Map<string, Set<string>>();

  constructor(private readonly jwtService: JwtService) {}

  registerHandlers(handlers: LiveWatcherHandlers): void {
    this.handlers = handlers;
  }

  async handleConnection(client: Socket): Promise<void> {
    const token = this.extractToken(client);
    if (!token) {
      client.disconnect(true);
      return;
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: process.env.JWT_SECRET ?? 'ads-management-dev-jwt-secret',
      });
      client.data.user = payload;
      this.clientRooms.set(client.id, new Set());
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    const rooms = this.clientRooms.get(client.id);
    this.clientRooms.delete(client.id);
    if (!rooms) return;

    for (const room of rooms) {
      this.notifyRoomReleased(room);
    }
  }

  @SubscribeMessage('watch_post')
  async handleWatchPost(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { postId?: number },
  ): Promise<{ ok: boolean; room?: string }> {
    const postId = Number(payload?.postId);
    if (!Number.isInteger(postId) || postId <= 0) {
      return { ok: false };
    }

    const room = `post:${postId}`;
    await client.join(room);
    this.trackRoom(client.id, room);
    this.handlers?.onWatchPost(postId);
    return { ok: true, room };
  }

  @SubscribeMessage('unwatch_post')
  async handleUnwatchPost(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { postId?: number },
  ): Promise<{ ok: boolean }> {
    const postId = Number(payload?.postId);
    if (!Number.isInteger(postId) || postId <= 0) {
      return { ok: false };
    }

    const room = `post:${postId}`;
    await client.leave(room);
    this.untrackRoom(client.id, room);
    this.notifyRoomReleased(room);
    return { ok: true };
  }

  @SubscribeMessage('watch_live')
  async handleWatchLive(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { settingId?: number; liveVideoId?: string },
  ): Promise<{ ok: boolean; room?: string }> {
    const liveVideoId = String(payload?.liveVideoId ?? '').trim();
    if (!liveVideoId) {
      return { ok: false };
    }
    const settingId =
      payload?.settingId && Number.isInteger(Number(payload.settingId))
        ? Number(payload.settingId)
        : undefined;

    const room = `live:${settingId ?? 'default'}:${liveVideoId}`;
    await client.join(room);
    this.trackRoom(client.id, room);
    this.handlers?.onWatchLive(settingId, liveVideoId);
    return { ok: true, room };
  }

  @SubscribeMessage('unwatch_live')
  async handleUnwatchLive(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { settingId?: number; liveVideoId?: string },
  ): Promise<{ ok: boolean }> {
    const liveVideoId = String(payload?.liveVideoId ?? '').trim();
    if (!liveVideoId) {
      return { ok: false };
    }
    const settingId =
      payload?.settingId && Number.isInteger(Number(payload.settingId))
        ? Number(payload.settingId)
        : undefined;

    const room = `live:${settingId ?? 'default'}:${liveVideoId}`;
    await client.leave(room);
    this.untrackRoom(client.id, room);
    this.notifyRoomReleased(room);
    return { ok: true };
  }

  emitPostComment(postId: number, payload: unknown): void {
    this.server?.to(`post:${postId}`).emit('fb:post:comment', payload);
  }

  emitPostEngagement(
    postId: number,
    payload: {
      postId: number;
      likes_count: number;
      comments_count: number;
      shares_count: number;
    },
  ): void {
    this.server?.to(`post:${postId}`).emit('fb:post:engagement', payload);
  }

  emitLiveComment(settingId: number | undefined, liveVideoId: string, payload: unknown): void {
    const room = `live:${settingId ?? 'default'}:${liveVideoId}`;
    this.server?.to(room).emit('fb:live:comment', payload);
    this.server?.to(`live:default:${liveVideoId}`).emit('fb:live:comment', payload);
  }

  emitLiveReply(settingId: number | undefined, liveVideoId: string, payload: unknown): void {
    const room = `live:${settingId ?? 'default'}:${liveVideoId}`;
    this.server?.to(room).emit('fb:live:reply', payload);
    this.server?.to(`live:default:${liveVideoId}`).emit('fb:live:reply', payload);
  }

  emitLiveStatus(
    settingId: number | undefined,
    liveVideoId: string,
    payload: {
      liveVideoId: string;
      mode: 'sse' | 'polling' | 'webhook' | 'ended' | 'error';
      live_views?: number | null;
      status?: string | null;
      message?: string;
    },
  ): void {
    const room = `live:${settingId ?? 'default'}:${liveVideoId}`;
    this.server?.to(room).emit('fb:live:status', payload);
    this.server?.to(`live:default:${liveVideoId}`).emit('fb:live:status', payload);
  }

  getRoomSubscriberCount(room: string): number {
    let count = 0;
    for (const rooms of this.clientRooms.values()) {
      if (rooms.has(room)) {
        count += 1;
      }
    }
    return count;
  }

  private trackRoom(clientId: string, room: string): void {
    let set = this.clientRooms.get(clientId);
    if (!set) {
      set = new Set();
      this.clientRooms.set(clientId, set);
    }
    set.add(room);
  }

  private untrackRoom(clientId: string, room: string): void {
    this.clientRooms.get(clientId)?.delete(room);
  }

  private notifyRoomReleased(room: string): void {
    if (this.getRoomSubscriberCount(room) > 0) return;

    if (room.startsWith('post:')) {
      const postId = Number(room.slice('post:'.length));
      if (Number.isInteger(postId) && postId > 0) {
        this.handlers?.onUnwatchPost(postId);
      }
      return;
    }

    if (room.startsWith('live:')) {
      const rest = room.slice('live:'.length);
      const colonIdx = rest.indexOf(':');
      if (colonIdx !== -1) {
        const rawSetting = rest.slice(0, colonIdx);
        const liveVideoId = rest.slice(colonIdx + 1);
        const settingId = rawSetting === 'default' ? undefined : Number(rawSetting);
        this.handlers?.onUnwatchLive(settingId, liveVideoId);
      }
    }
  }

  private extractToken(client: Socket): string | undefined {
    const authToken = client.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.trim().replace(/^Bearer\s+/i, '');
    }
    const header = client.handshake.headers?.authorization;
    if (typeof header === 'string') {
      const [scheme, token] = header.split(' ');
      if (scheme?.toLowerCase() === 'bearer' && token) {
        return token.trim();
      }
    }
    this.logger.debug(`Rejected unauthenticated socket ${client.id}`);
    return undefined;
  }
}
