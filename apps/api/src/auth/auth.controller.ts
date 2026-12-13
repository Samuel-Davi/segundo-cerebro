import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Put,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  authConfigSchema,
  authUserSchema,
  changePasswordSchema,
  loginSchema,
  registerSchema,
  userSchema,
  type AuthConfig,
  type AuthUser,
  type ChangePasswordInput,
  type LoginInput,
  type RegisterInput,
  type User,
} from '@segundo-cerebro/shared';
import type { Request, Response } from 'express';
import { AppError } from '../common/app-error';
import { CurrentUser } from '../common/current-user';
import { RateLimiter } from '../common/rate-limiter';
import { ApiZodBody, ApiZodResponse } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { APP_CONFIG, type AppConfig } from '../config/config.module';
import { AuthService } from './auth.service';
import { REFRESH_COOKIE, clearAuthCookies, setAuthCookies } from './cookies';
import { Public } from './public.decorator';
import { RegistrationEnabledGuard } from './registration-enabled.guard';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly service: AuthService,
    private readonly currentUser: CurrentUser,
    private readonly limiter: RateLimiter,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Public()
  @Get('config')
  @ApiOperation({
    summary: 'O que a tela de login pode mostrar (cadastro aberto?)',
  })
  @ApiZodResponse(authConfigSchema)
  publicConfig(): Promise<AuthConfig> {
    return this.service.publicConfig();
  }

  @Public()
  @UseGuards(RegistrationEnabledGuard)
  @Post('register')
  @ApiOperation({ summary: 'Cria a conta e abre a sessão (cookies httpOnly)' })
  @ApiZodBody(registerSchema)
  @ApiZodResponse(authUserSchema, 201)
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthUser> {
    await this.limit(req, body.email);
    const { user, tokens } = await this.service.register(body);
    setAuthCookies(res, tokens, this.config);
    return user;
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Abre a sessão com e-mail e senha' })
  @ApiZodBody(loginSchema)
  @ApiZodResponse(authUserSchema)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthUser> {
    await this.limit(req, body.email);
    const { user, tokens } = await this.service.login(body);
    setAuthCookies(res, tokens, this.config);
    await this.limiter.reset(`email:${body.email}`);
    return user;
  }

  /** Public on purpose: it is called when the access cookie has already expired. */
  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Troca o refresh token por um novo par (rotação com detecção de reuso)',
  })
  @ApiZodResponse(authUserSchema)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AuthUser> {
    try {
      const { user, tokens } = await this.service.refresh(this.cookie(req, REFRESH_COOKIE));
      setAuthCookies(res, tokens, this.config);
      return user;
    } catch (error) {
      clearAuthCookies(res, this.config);
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  @ApiOperation({ summary: 'Encerra a sessão (revoga o refresh token) e limpa os cookies' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.service.logout(this.cookie(req, REFRESH_COOKIE));
    clearAuthCookies(res, this.config);
  }

  @Put('password')
  @HttpCode(204)
  @ApiOperation({ summary: 'Troca a senha e encerra a sessão nos outros aparelhos' })
  @ApiZodBody(changePasswordSchema)
  async changePassword(
    @Body(new ZodValidationPipe(changePasswordSchema)) body: ChangePasswordInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const { AUTH_RATE_LIMIT_MAX: max, AUTH_RATE_LIMIT_TTL_MS: windowMs } = this.config;
    const key = `password:${this.currentUser.id}`;
    if (!(await this.limiter.allow(key, max, windowMs))) throw AppError.tooManyRequests();
    setAuthCookies(res, await this.service.changePassword(this.currentUser.id, body), this.config);
    await this.limiter.reset(key);
  }

  @Get('me')
  @ApiOperation({ summary: 'Usuário da sessão atual' })
  @ApiZodResponse(userSchema)
  me(): Promise<User> {
    return this.service.me(this.currentUser.id);
  }

  private cookie(req: Request, name: string): string | undefined {
    return (req.cookies as Record<string, string> | undefined)?.[name];
  }

  /** Per-IP and per-e-mail limits, so one address cannot be hammered from many IPs either. */
  private async limit(req: Request, email: string): Promise<void> {
    const { AUTH_RATE_LIMIT_MAX: max, AUTH_RATE_LIMIT_TTL_MS: windowMs } = this.config;
    const allowed =
      (await this.limiter.allow(`ip:${req.ip}`, max * 2, windowMs)) &&
      (await this.limiter.allow(`email:${email}`, max, windowMs));
    if (!allowed) throw AppError.tooManyRequests();
  }
}
