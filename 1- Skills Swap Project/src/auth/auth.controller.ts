import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { photoUploadOptions } from '../photos/photo-upload-options';
import type { UploadedPhoto } from '../photos/uploaded-photo';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtAuthGuard } from './jwt-auth/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @UseInterceptors(FileInterceptor('ProfileImage', photoUploadOptions))
  register(@Body() input: RegisterDto, @UploadedFile() file?: UploadedPhoto) {
    return this.authService.register(input, file);
  }

  @Post('login')
  login(@Body() input: LoginDto) {
    return this.authService.login(input);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getCurrentUser(@Req() request: { user: { id: number } }) {
    return this.authService.getCurrentUser(request.user.id);
  }

}
