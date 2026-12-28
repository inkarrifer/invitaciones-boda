import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UserRole } from '@prisma/client';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  CreateGuestGroupDto,
  UpdateGuestGroupDto,
} from './dto/guest-group.dto';
import { EventsService } from './events.service';

@Controller('api/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.COUPLE)
export class AdminGuestsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get('events/:slug/guests')
  listGuests(@Param('slug') slug: string) {
    return this.eventsService.listGuestGroups(slug);
  }

  @Get('events/:slug/guests/import/template')
  async downloadGuestsTemplate(
    @Query('format') format: string | undefined,
    @Res() res: Response,
  ) {
    const targetFormat = format === 'csv' ? 'csv' : 'xlsx';
    const { buffer, mimeType, filename } =
      await this.eventsService.getGuestsImportTemplate(targetFormat);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(buffer);
  }

  @Post('events/:slug/guests/import/preview')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  previewGuestsImport(
    @Param('slug') slug: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.eventsService.previewGuestsImport(slug, file);
  }

  @Post('events/:slug/guests/import/commit')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  commitGuestsImport(
    @Param('slug') slug: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.eventsService.commitGuestsImport(slug, file);
  }

  @Post('events/:slug/guests')
  createGuest(
    @Param('slug') slug: string,
    @Body() dto: CreateGuestGroupDto,
  ) {
    return this.eventsService.createGuestGroup(slug, dto);
  }

  @Patch('guests/:id')
  updateGuest(@Param('id') id: string, @Body() dto: UpdateGuestGroupDto) {
    return this.eventsService.updateGuestGroup(id, dto);
  }

  @Post('guests/:id/regenerate-token')
  regenerateToken(@Param('id') id: string) {
    return this.eventsService.regenerateGuestGroupToken(id);
  }

  @Delete('guests/:id')
  deleteGuest(@Param('id') id: string) {
    return this.eventsService.deleteGuestGroup(id);
  }
}
