# 05 · Datos

Todas las tablas llevan `id` y `createdAt`; las editables, también `updatedAt`. El dinero es un entero en la unidad mínima (`amount`) más `currency`.

## Identidad
| Tabla | Campos principales |
|---|---|
| User | name, email (único), emailVerified, image, role (USER, ADMIN), status, timezone, referralCode (único) |
| Session, Account, Verification, TwoFactor | Gestionadas por la librería de autenticación |
| InstructorProfile | userId (único), slug (único), headline, bio, links, commissionPct opcional, payoutDetails cifrado, status |
| InstructorApplication | userId, motivation, sampleUrl, status, reviewedBy, reviewNote |

Ser instructor no es un rol: es tener un InstructorProfile activo.

## Catálogo
| Tabla | Campos principales |
|---|---|
| Category | name, slug (único), parentId opcional, position |
| Course | slug (único), title, subtitle, description, level, language, coverId, trailerId, demoUrl, outcomes, requirements, price, currency, inSubscription, status, publishedAt, ratingAvg, ratingCount |
| CourseInstructor | courseId, userId, isOwner, sharePct |
| Module | courseId, title, position |
| Lesson | moduleId, type (VIDEO, TEXT, FILE, QUIZ), title, content, videoId, durationSec, isPreview, isRequired, isVisible, position |
| CourseInvitation | courseId, userId, sharePct, status. Una pendiente por curso y persona |
| Asset | ownerId, courseId, kind (IMAGE, VIDEO, FILE), name, mime, size |
| LessonResource | lessonId, assetId |
| CourseReview | courseId, isChange, status, note, comments, submittedBy, reviewedBy, reviewedAt. Una pendiente por curso |

La suma de `sharePct` de un curso es siempre 100. Hay un solo titular por curso.

## Aprendizaje
| Tabla | Campos principales |
|---|---|
| Enrollment | userId + courseId (único), source (PURCHASE, SUBSCRIPTION, FREE, MANUAL), status, completedAt |
| LessonProgress | userId + lessonId (único), positionSec, completedAt |
| WatchTime | userId, courseId, date, seconds (único por usuario, curso y día) |
| Quiz | lessonId (único), passPct, maxAttempts, shuffle |
| Question, Option | quizId, text, type, position / questionId, text, isCorrect |
| QuizAttempt | quizId, userId, answers (copia de preguntas y respuestas), scorePct, passed, submittedAt |
| QuizGrant | quizId, userId: intento extra concedido por quien enseña |
| Note | userId, lessonId, atSec, body |
| Thread, Reply | lessonId, userId, title, body, resolved / threadId, userId, body, isInstructor |
| Rating | userId + courseId (único), stars, comment, status |
| Certificate | userId + courseId (único), code (único), studentName, courseTitle, instructors, durationSec, issuedAt, revokedAt |

## Ventas
Montos enteros en centavos.

| Tabla | Campos principales |
|---|---|
| Plan | name, description, months, price, currency, active |
| Subscription | userId (único), planId, currentPeriodEnd, cancelledAt, remindedFor, endedFor |
| SubscriptionPeriod | subscriptionId, orderItemId (único), start, end, refundedAt |
| CartItem | userId + courseId (único) |
| Order | number (único), userId, status, subtotal, discount, total, currency, couponCode, billingName, billingTaxId, expiresAt, paidAt |
| OrderItem | orderId, courseId o planId, title, price, discount, months, commissionPct, shares (reparto copiado), refundedAt |
| Payment | orderId, provider + providerRef (único), status, amount, reference, receiptId, comments, reviewedBy |
| PaymentEvent | provider + eventId (único), result, payload |
| Refund | itemId, amount, reason, status, comments, processedBy |
| Coupon | code (único), type, value, startsAt, endsAt, maxUses, perUser, courseIds, forPlans, active |
| CouponRedemption | orderId (único), couponId, userId |
| Upload | ownerId, kind (comprobante o QR), mime, size, hash |

La base impide un total que no cuadre, dos comprobantes en revisión, dos reembolsos de una compra y cambiar o borrar un asiento. Se guardan el nombre y el NIT para la factura, pero no se emite: la facturación electrónica depende de la modalidad que asigne Impuestos Nacionales.

## Ganancias y recompensas
| Tabla | Campos principales |
|---|---|
| LedgerEntry | userId, type (SALE, SUBSCRIPTION, REFUND, PAYOUT, ADJUSTMENT; REFERRAL si se construye), amount con signo, currency, availableAt, itemId, splitId, courseId, payoutId, note |
| SubscriptionSplit | periodId + index (único), start, end, amount, seconds |
| PayoutAccount | userId (único), details cifrado, updatedAt |
| Payout | userId, amount, status, details (copia cifrada de la cuenta), startedAt, comments, processedBy, processedAt |
| Referral | referrerId, referredId (único), orderId, status |

El saldo se calcula sumando asientos; no se guarda como número editable. La base impide dos retiros abiertos por persona y dos asientos de una misma venta.

## Comunidad y sistema
| Tabla | Campos principales |
|---|---|
| ForumCategory, Topic, Post | name, courseId opcional / authorId, title, pinned, locked, status / topicId, authorId, body, status |
| PostVote | postId + userId (único) |
| Report | targetType, targetId, reporterId, reason, status |
| Page | slug (único), title, body, published |
| Setting | key (única), value |
| Notification | userId, type, data, readAt |
| AuditLog | actorId, action, targetType, targetId, before, after, ip |

## Conservación
- LedgerEntry y AuditLog solo admiten altas; pedidos y pagos no se borran.
- Eliminar una cuenta borra perfil, notas, intentos, certificados, sesiones y cuenta bancaria, y anonimiza nombre, correo e imagen. Quedan los pedidos con sus datos de factura, los asientos, la auditoría y, sin su nombre, sus reseñas y preguntas.
- Un curso con alumnos se archiva; no se elimina.
