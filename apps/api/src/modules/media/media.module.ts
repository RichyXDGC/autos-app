import { Module } from '@nestjs/common';
import { CloudinaryService } from './cloudinary.service';
import { LocalStorageService } from './local-storage.service';

@Module({
  providers: [CloudinaryService, LocalStorageService],
  exports: [CloudinaryService, LocalStorageService],
})
export class MediaModule {}
