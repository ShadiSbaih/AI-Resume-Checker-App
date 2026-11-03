import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MONGOOSE_MODELS } from './schemas';

@Global()
@Module({
  imports: [MongooseModule.forFeature([...MONGOOSE_MODELS])],
  exports: [MongooseModule],
})
export class DatabaseModule {}
