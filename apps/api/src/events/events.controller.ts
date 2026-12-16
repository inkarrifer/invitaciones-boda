import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CreateRsvpDto } from './dto/create-rsvp.dto';
import { EventsService } from './events.service';

@Controller('api/events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get(':slug')
  getEvent(@Param('slug') slug: string) {
    return this.eventsService.getPublicEventBySlug(slug);
  }

  @Post(':slug/rsvp')
  createRsvp(@Param('slug') slug: string, @Body() dto: CreateRsvpDto) {
    return this.eventsService.createRsvp(slug, dto);
  }
}
