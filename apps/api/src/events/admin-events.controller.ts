import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { UpdateEventDto } from './dto/update-event.dto';
import { EventsService } from './events.service';

@Controller('api/admin/events')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.COUPLE)
export class AdminEventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  listEvents() {
    return this.eventsService.listAdminEvents();
  }

  @Get(':slug')
  getEvent(@Param('slug') slug: string) {
    return this.eventsService.getAdminEventBySlug(slug);
  }

  @Patch(':slug')
  updateEvent(@Param('slug') slug: string, @Body() dto: UpdateEventDto) {
    return this.eventsService.updateEvent(slug, dto);
  }

  @Post(':slug/cover')
  @UseInterceptors(FileInterceptor('file'))
  uploadCover(
    @Param('slug') slug: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.eventsService.uploadCoverImage(slug, file);
  }

  @Delete(':slug/cover')
  deleteCover(@Param('slug') slug: string) {
    return this.eventsService.deleteCoverImage(slug);
  }

  @Post(':slug/photos')
  @UseInterceptors(FileInterceptor('file'))
  uploadPhoto(
    @Param('slug') slug: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('caption') caption?: string,
  ) {
    return this.eventsService.addGalleryPhoto(slug, file, caption);
  }

  @Delete('photos/:photoId')
  deletePhoto(@Param('photoId') photoId: string) {
    return this.eventsService.deleteGalleryPhoto(photoId);
  }

  @Get(':slug/rsvps')
  listRsvps(@Param('slug') slug: string) {
    return this.eventsService.listEventRsvps(slug);
  }
}
