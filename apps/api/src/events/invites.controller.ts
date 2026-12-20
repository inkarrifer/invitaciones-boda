import { Controller, Get, Param } from '@nestjs/common';
import { EventsService } from './events.service';

@Controller('api/invites')
export class InvitesController {
  constructor(private readonly eventsService: EventsService) {}

  @Get(':token')
  getInviteByToken(@Param('token') token: string) {
    return this.eventsService.getPublicInviteByToken(token);
  }
}
