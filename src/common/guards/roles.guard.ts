import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';

// 角色守卫
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // 获取isPublic注解
    const isPublic = this.reflector.get<string[]>('isPublic', context.getHandler());

    // 所有角色可访问的接口
    if (isPublic) {
      return true;
    }

    const request: Request = context.switchToHttp().getRequest();

    const user: any = request.user;

    const { username, owner, idAdmin, isGlobalAdmin } = user;

    return true;
  }
}
