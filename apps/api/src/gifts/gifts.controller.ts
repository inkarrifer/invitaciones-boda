import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { CreateContributionDto } from './dto/create-contribution.dto';
import { GiftsService } from './gifts.service';

@Controller('api/events/:slug/gifts')
export class GiftsController {
  constructor(private readonly giftsService: GiftsService) {}

  @Get()
  getPublicGifts(@Param('slug') slug: string) {
    return this.giftsService.getPublicGiftsBySlug(slug);
  }

  @Get('payment-methods')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  getPublicPaymentMethods(@Param('slug') slug: string) {
    return this.giftsService.getPublicPaymentMethods(slug);
  }

  @Post(':giftId/contributions')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @UseInterceptors(
    FileInterceptor('receipt', { limits: { fileSize: 8 * 1024 * 1024 } }),
  )
  createContribution(
    @Param('slug') slug: string,
    @Param('giftId') giftId: string,
    @Body() dto: CreateContributionDto,
    @UploadedFile() receipt?: Express.Multer.File,
  ) {
    return this.giftsService.createManualContribution(
      slug,
      giftId,
      dto,
      receipt,
    );
  }

  @Post(':giftId/checkout')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  createCheckout(
    @Param('slug') slug: string,
    @Param('giftId') giftId: string,
    @Body() dto: CreateCheckoutDto,
  ) {
    return this.giftsService.createCardCheckout(slug, giftId, dto);
  }

  @Get('contributions/:contributionId/status')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  getContributionStatus(
    @Param('slug') slug: string,
    @Param('contributionId') contributionId: string,
    @Query('paymentId') paymentId?: string,
  ) {
    return this.giftsService.getPublicContributionStatus(
      slug,
      contributionId,
      paymentId,
    );
  }
}
