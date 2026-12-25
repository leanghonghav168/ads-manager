import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { createObserveModule } from '@nestjs/observe';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { CategoryModule } from './category/category.module.js';
import { CustomerModule } from './customer/customer.module.js';
import { getDatabaseOptions } from './database/database.config.js';
import { OptionModule } from './option/option.module.js';
import { OrderModule } from './order/order.module.js';
import { PricingModule } from './pricing/pricing.module.js';
import { ProductModule } from './product/product.module.js';
import { TelegramModule } from './telegram/telegram.module.js';
import { FacebookModule } from './facebook/facebook.module.js';
import { UnitModule } from './unit/unit.module.js';
import { UserModule } from './user/user.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'core',
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        ...getDatabaseOptions(),
        autoLoadEntities: true,
      }),
    }),
    UserModule,
    AuthModule,
    CustomerModule,
    PricingModule,
    CategoryModule,
    OptionModule,
    ProductModule,
    UnitModule,
    OrderModule,
    TelegramModule,
    FacebookModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
