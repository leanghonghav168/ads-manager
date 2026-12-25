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

export interface TelegramChatWatcherHandlers {
  onWatchChat: (
    settingId: number | undefined,
    conversationId?: number,
    personalAccountId?: number,
  ) => void;
  onUnwatchChat: (
    settingId: number | undefined,
    conversationId?: number,
    personalAccountId?: number,
  ) => void;
}

@Injectable()
@WebSocketGateway({
  namespace: '/telegram',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class TelegramChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(TelegramChatGateway.name);

  @WebSocketServer()
  server?: Server;

  private chatHandlers?: TelegramChatWatcherHandlers;
  private readonly clientRooms = new Map<string, Set<string>>();

  constructor(private readonly jwtService: JwtService) {}

  registerChatHandlers(handlers: TelegramChatWatcherHandlers): void {
    this.chatHandlers = handlers;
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

  @SubscribeMessage('watch_chat')
  async handleWatchChat(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { settingId?: number; personalAccountId?: number; conversationId?: number },
  ): Promise<{ ok: boolean; room: string }> {
    const rawPersonal = Number(payload?.personalAccountId);
    const personalAccountId =
      Number.isInteger(rawPersonal) && rawPersonal > 0 ? rawPersonal : undefined;
    const rawSetting = Number(payload?.settingId);
    const settingId = Number.isInteger(rawSetting) && rawSetting > 0 ? rawSetting : undefined;
    const rawConv = Number(payload?.conversationId);
    const conversationId = Number.isInteger(rawConv) && rawConv > 0 ? rawConv : undefined;

    const prefix = personalAccountId
      ? `personal:${personalAccountId}`
      : `chat:${settingId ?? 'default'}`;
    const room = conversationId ? `${prefix}:${conversationId}` : prefix;

    await client.join(room);
    this.trackRoom(client.id, room);
    this.chatHandlers?.onWatchChat(settingId, conversationId, personalAccountId);
    return { ok: true, room };
  }

  @SubscribeMessage('unwatch_chat')
  async handleUnwatchChat(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { settingId?: number; personalAccountId?: number; conversationId?: number },
  ): Promise<{ ok: boolean }> {
    const rawPersonal = Number(payload?.personalAccountId);
    const personalAccountId =
      Number.isInteger(rawPersonal) && rawPersonal > 0 ? rawPersonal : undefined;
    const rawSetting = Number(payload?.settingId);
    const settingId = Number.isInteger(rawSetting) && rawSetting > 0 ? rawSetting : undefined;
    const rawConv = Number(payload?.conversationId);
    const conversationId = Number.isInteger(rawConv) && rawConv > 0 ? rawConv : undefined;

    const prefix = personalAccountId
      ? `personal:${personalAccountId}`
      : `chat:${settingId ?? 'default'}`;
    const room = conversationId ? `${prefix}:${conversationId}` : prefix;

    await client.leave(room);
    this.untrackRoom(client.id, room);
    this.notifyRoomReleased(room);
    return { ok: true };
  }

  emitChatMessage(settingId: number, conversationId: number, payload: unknown): void {
    this.server?.to(`chat:${settingId}`).emit('tg:chat:message', payload);
    this.server?.to('chat:default').emit('tg:chat:message', payload);
    this.server?.to(`chat:${settingId}:${conversationId}`).emit('tg:chat:message', payload);
    this.server?.to(`chat:default:${conversationId}`).emit('tg:chat:message', payload);
  }

  emitChatConversations(settingId: number, payload: unknown): void {
    this.server?.to(`chat:${settingId}`).emit('tg:chat:conversations', payload);
    this.server?.to('chat:default').emit('tg:chat:conversations', payload);
  }

  emitPersonalChatMessage(
    personalAccountId: number,
    conversationId: number,
    payload: unknown,
  ): void {
    this.server?.to(`personal:${personalAccountId}`).emit('tg:chat:message', payload);
    this.server
      ?.to(`personal:${personalAccountId}:${conversationId}`)
      .emit('tg:chat:message', payload);
  }

  emitPersonalChatConversations(personalAccountId: number, payload: unknown): void {
    this.server
      ?.to(`personal:${personalAccountId}`)
      .emit('tg:chat:conversations', payload);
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

    if (room.startsWith('personal:')) {
      const rest = room.slice('personal:'.length);
      const colonIdx = rest.indexOf(':');
      if (colonIdx === -1) {
        const personalId = Number(rest);
        if (Number.isInteger(personalId) && personalId > 0) {
          this.chatHandlers?.onUnwatchChat(undefined, undefined, personalId);
        }
      } else {
        const personalId = Number(rest.slice(0, colonIdx));
        const convPart = Number(rest.slice(colonIdx + 1));
        const conversationId = Number.isInteger(convPart) && convPart > 0 ? convPart : undefined;
        if (Number.isInteger(personalId) && personalId > 0) {
          this.chatHandlers?.onUnwatchChat(undefined, conversationId, personalId);
        }
      }
      return;
    }

    if (room.startsWith('chat:')) {
      const rest = room.slice('chat:'.length);
      const colonIdx = rest.indexOf(':');
      if (colonIdx === -1) {
        const settingId = rest === 'default' ? undefined : Number(rest);
        this.chatHandlers?.onUnwatchChat(settingId, undefined, undefined);
      } else {
        const rawSetting = rest.slice(0, colonIdx);
        const convPart = Number(rest.slice(colonIdx + 1));
        const settingId = rawSetting === 'default' ? undefined : Number(rawSetting);
        const conversationId = Number.isInteger(convPart) && convPart > 0 ? convPart : undefined;
        this.chatHandlers?.onUnwatchChat(settingId, conversationId, undefined);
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
    this.logger.debug(`Rejected unauthenticated Telegram socket ${client.id}`);
    return undefined;
  }
}
