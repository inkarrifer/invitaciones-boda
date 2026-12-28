import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ContributionStatus,
  PaymentMethodType,
  UserRole,
} from '@prisma/client';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CreateGiftItemDto, UpdateGiftItemDto } from './dto/gift-item.dto';
import {
  CreatePaymentMethodDto,
  ReorderPaymentMethodsDto,
  UpdatePaymentMethodDto,
} from './dto/payment-method.dto';
import { ReviewContributionDto } from './dto/review-contribution.dto';
import { UpdateRegistryDto } from './dto/update-registry.dto';
import { GiftsService } from './gifts.service';

@Controller('api/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.COUPLE)
export class AdminGiftsController {
  constructor(private readonly giftsService: GiftsService) {}

  @Get('events/:slug/gifts')
  getRegistry(@Param('slug') slug: string) {
    return this.giftsService.getAdminRegistryByEventSlug(slug);
  }

  @Patch('events/:slug/gifts/registry')
  updateRegistry(@Param('slug') slug: string, @Body() dto: UpdateRegistryDto) {
    return this.giftsService.updateAdminRegistry(slug, dto);
  }

  @Post('events/:slug/gifts/items')
  createItem(@Param('slug') slug: string, @Body() dto: CreateGiftItemDto) {
    return this.giftsService.createGiftItem(slug, dto);
  }

  @Get('events/:slug/gifts/items/import/template')
  async downloadGiftsTemplate(
    @Query('format') format: string | undefined,
    @Res() res: Response,
  ) {
    const targetFormat = format === 'csv' ? 'csv' : 'xlsx';
    const { buffer, mimeType, filename } =
      await this.giftsService.getGiftsImportTemplate(targetFormat);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(buffer);
  }

  @Post('events/:slug/gifts/items/import/preview')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  previewGiftsImport(
    @Param('slug') slug: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.giftsService.previewGiftsImport(slug, file);
  }

  @Post('events/:slug/gifts/items/import/commit')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  commitGiftsImport(
    @Param('slug') slug: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.giftsService.commitGiftsImport(slug, file);
  }

  @Patch('gifts/items/:id')
  updateItem(@Param('id') id: string, @Body() dto: UpdateGiftItemDto) {
    return this.giftsService.updateGiftItem(id, dto);
  }

  @Delete('gifts/items/:id')
  deleteItem(@Param('id') id: string) {
    return this.giftsService.deleteGiftItem(id);
  }

  @Post('gifts/items/:id/image')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 8 * 1024 * 1024 } }),
  )
  uploadItemImage(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.giftsService.uploadGiftItemImage(id, file);
  }

  @Delete('gifts/items/:id/image')
  deleteItemImage(@Param('id') id: string) {
    return this.giftsService.deleteGiftItemImage(id);
  }

  @Post('events/:slug/gifts/payment-methods')
  createPaymentMethod(
    @Param('slug') slug: string,
    @Body() dto: CreatePaymentMethodDto,
  ) {
    return this.giftsService.createPaymentMethod(slug, dto);
  }

  @Post('events/:slug/gifts/payment-methods/reorder')
  reorderPaymentMethods(
    @Param('slug') slug: string,
    @Body() dto: ReorderPaymentMethodsDto,
  ) {
    return this.giftsService.reorderPaymentMethods(slug, dto.orderedIds);
  }

  @Patch('gifts/payment-methods/:id')
  updatePaymentMethod(
    @Param('id') id: string,
    @Body() dto: UpdatePaymentMethodDto,
  ) {
    return this.giftsService.updatePaymentMethod(id, dto);
  }

  @Delete('gifts/payment-methods/:id')
  deletePaymentMethod(@Param('id') id: string) {
    return this.giftsService.deletePaymentMethod(id);
  }

  @Post('gifts/payment-methods/:id/qr')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 8 * 1024 * 1024 } }),
  )
  uploadPaymentMethodQr(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.giftsService.uploadPaymentMethodQr(id, file);
  }

  @Delete('gifts/payment-methods/:id/qr')
  deletePaymentMethodQr(@Param('id') id: string) {
    return this.giftsService.deletePaymentMethodQr(id);
  }

  @Get('events/:slug/gifts/contributions')
  listContributions(
    @Param('slug') slug: string,
    @Query('status') status?: ContributionStatus,
    @Query('methodType') methodType?: PaymentMethodType,
    @Query('scope') scope?: 'event' | 'registry',
  ) {
    return this.giftsService.listAdminContributions(slug, {
      status,
      methodType,
      scope,
    });
  }

  @Get('events/:slug/gifts/contributions/export')
  async exportContributions(
    @Param('slug') slug: string,
    @Query('status') status: ContributionStatus | undefined,
    @Query('methodType') methodType: PaymentMethodType | undefined,
    @Query('scope') scope: 'event' | 'registry' | undefined,
    @Res() res: Response,
  ) {
    const { csv, filename } = await this.giftsService.exportContributionsCsv(
      slug,
      { status, methodType, scope },
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(csv);
  }

  @Patch('gifts/contributions/:id/review')
  reviewContribution(
    @Param('id') id: string,
    @Body() dto: ReviewContributionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.giftsService.reviewContribution(id, dto, req.user);
  }

  @Get('gifts/contributions/:id/receipt')
  async getReceipt(@Param('id') id: string, @Res() res: Response) {
    const { buffer, mimeType } =
      await this.giftsService.getContributionReceipt(id);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Disposition', 'inline');
    res.send(buffer);
  }

  @Delete('gifts/contributions/:id')
  @Roles(UserRole.ADMIN)
  deleteContribution(@Param('id') id: string) {
    return this.giftsService.deleteContribution(id);
  }
}
