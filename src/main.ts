import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalFilters(new AllExceptionsFilter());
  app.setGlobalPrefix('api/v1');
  // app.use(bodyParser.json({ limit: '10mb' }));
  // app.use(bodyParser.urlencoded({ limit: '10mb', extended: true }));

  // const defaultAllowed = [
  //   'http://localhost:4173',
  //   'http://localhost:3000',
  //   'http://localhost:5173',
  //   'https://tadreeby.vercel.app',
  //   'https://tadreeby-backend-production.up.railway.app/api',
  //   'https://tadreeby-online.vercel.app',
  //   'https://tadreeby.apps.taqat.academy'
  // ];

  // const allowedOrigins = process.env.ALLOWED_ORIGINS
  //   ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim())
  //   : defaultAllowed;
  // const allowAll = process.env.ALLOW_ALL_ORIGINS === 'true';

  // app.enableCors({
  //   origin: allowAll
  //     ? true
  //     : (origin, callback) => {
  //       if (!origin) return callback(null, true);
  //       if (allowedOrigins.indexOf(origin) !== -1) return callback(null, true);
  //       return callback(new Error('Not allowed by CORS'));
  //     },
  //   methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  //   allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  //   credentials: true,
  //   optionsSuccessStatus: 200,
  // });



  app.enableCors({
    origin: [
      process.env.LOCAL_FRONTEND_URL,
      process.env.FRONTEND_URL,
      process.env.SWAGGER_URL,
    ],
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-workspace-id'],
    exposedHeaders: ['Content-Length', 'X-Request-Id'],
    maxAge: 86400,
  });






  // app.enableCors({
  //   origin: true,
  //   methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  //   allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  //   credentials: true,
  //   optionsSuccessStatus: 200,
  // });

  const config = new DocumentBuilder()
    .setTitle('Tadreeby API')
    .setDescription('Tadreeby API Documentation')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  try {
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('/api/v1/docs', app, document);
    console.log(' Swagger enabled successfully at /api/v1/docs');
  } catch (error) {
    console.error('Swagger setup failed:', error instanceof Error ? error.message : String(error));
  }

  // const document = SwaggerModule.createDocument(app, config);
  // SwaggerModule.setup('api', app, document);
  console.log("DB URL:", process.env.DATABASE_URL);


  const port = process.env.PORT || 6060;
  await app.listen(port);

  console.log(`Swagger API on http://localhost:${port}/api/v1/docs`);

  // console.log(`Server running on http://localhost:${port}/api`);
  // console.log(`Swagger at http://localhost:${port}/docs`);
}
bootstrap();
