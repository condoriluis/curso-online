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
| Tabla | Campos principales |
|---|---|
| Plan | name, interval, price, currency, active |
| Subscription | userId, planId, status, currentPeriodEnd, cancelAtPeriodEnd, provider, providerRef |
| SubscriptionPeriod | subscriptionId, start, end, paymentId |
| CartItem | userId + courseId (único) |
| Order | userId, number (único), status, subtotal, discount, total, currency, couponId |
| OrderItem | orderId, courseId o planId, title, price, commissionPct, repartos copiados |
| Payment | orderId, provider, providerRef (único por proveedor), status, amount, receiptAssetId |
| PaymentEvent | provider + eventId (único), type, payload, processedAt |
| Refund | paymentId, amount, reason, status, approvedBy |
| Coupon | code (único), type, value, startsAt, endsAt, maxUses, perUser, courseIds |
| CouponRedemption | couponId, userId, orderId |

Los impuestos y la factura electrónica dependen del país y se especifican cuando se confirme la decisión 1.

## Ganancias y recompensas
| Tabla | Campos principales |
|---|---|
| LedgerEntry | userId, type (SALE, SUBSCRIPTION, REFERRAL, REFUND, PAYOUT, ADJUSTMENT), amount con signo, currency, availableAt, sourceId |
| Payout | userId, amount, status, reference, processedBy |
| Referral | referrerId, referredId (único), orderId, status |

El saldo se calcula sumando asientos; no se guarda como número editable.

## Comunidad y sistema
| Tabla | Campos principales |
|---|---|
| ForumCategory, Topic, Post | name, courseId opcional / authorId, title, pinned, locked, status / topicId, authorId, body, status |
| PostVote | postId + userId (único) |
| Report | targetType, targetId, reporterId, reason, status |
| Page | slug (único), title, content, published |
| Setting | key (única), value |
| Notification | userId, type, data, readAt |
| AuditLog | actorId, action, targetType, targetId, before, after, ip |

## Conservación
- LedgerEntry y AuditLog solo admiten altas; pedidos y pagos no se borran.
- Eliminar una cuenta anonimiza nombre, correo e imagen, y conserva los registros de venta exigidos.
- Un curso con alumnos se archiva; no se elimina.
