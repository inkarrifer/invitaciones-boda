import { Module } from '@nestjs/common';
import { IntegrationsModule } from '../integrations/integrations.module';
import { StorageModule } from '../storage/storage.module';
import { AdminEventsController } from './admin-events.controller';
import { AdminGuestsController } from './admin-guests.controller';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { InvitesController } from './invites.controller';

@Module({
  imports: [IntegrationsModule, StorageModule],
  controllers: [
    EventsController,
    AdminEventsController,
    InvitesController,
    AdminGuestsController,
  ],
  providers: [EventsService],
  exports: [EventsService],
})
export class EventsModule {}
