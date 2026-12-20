import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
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
