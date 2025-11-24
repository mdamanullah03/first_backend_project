# API Documentation

Base URL: `http://localhost:5000`

All protected endpoints require a JWT in the `Authorization` header:

`Authorization: Bearer <token>`

Obtain the token via **Auth → Login**.

---

## 1. Auth

### 1.1 Login

- **POST** `/api/auth/login`
- **Public**

**Request body**:
```json
{
  "email": "admin@example.com",
  "password": "admin123"
}
```

**Success response (200)**:
```json
{
  "message": "Login successful",
  "token": "<JWT_TOKEN>",
  "user": {
    "id": "...",
    "name": "Admin",
    "email": "admin@example.com",
    "role": "Admin"
  }
}
```

Use the `token` for all other APIs.

---

### 1.2 Register User (Admin only)

- **POST** `/api/auth/register`
- **Auth**: Admin

**Request body**:
```json
{
  "name": "Manager 1",
  "email": "manager1@example.com",
  "password": "password123",
  "role": "Manager"   // Admin | Manager | Support
}
```

---

### 1.3 Get Users (Admin only)

- **GET** `/api/auth/users`
- **Auth**: Admin

Returns list of users (without password).

---

### 1.4 Profile

- **GET** `/api/auth/profile`
- **Auth**: any logged-in user

Returns current user profile.

---

## 2. Roles & Access Test

Base path: `/api/roles`

- **GET** `/api/roles/admin` – Admin only
- **GET** `/api/roles/manager` – Admin or Manager
- **GET** `/api/roles/support` – Admin, Manager, or Support
- **GET** `/api/roles/me` – Any authenticated user, returns decoded token info.

All require `Authorization: Bearer <token>`.

---

## 3. Categories & Subcategories

### 3.1 Categories

Base path: `/api/categories`

#### 3.1.1 Create Category (Admin)

- **POST** `/api/categories`
- **Auth**: Admin

**Request body** (example for inventory top-level category):
```json
{
  "name": "Finished Goods",
  "module": "inventory",   // e.g. "inventory", "product", "project"
  "parentId": null,         // null = top-level
  "description": "Top level inventory category",
  "isActive": true,
  "sortOrder": 1
}
```

#### 3.1.2 List Categories

- **GET** `/api/categories?module=inventory&parentId=null`
- **Auth**: Admin, Manager, Support

Query params:
- `module` – filter by module (`inventory`, `product`, etc.)
- `parentId`:
  - not set → all in module
  - `null` → only top-level
  - an ID → children of that parent

#### 3.1.3 Get Category by ID

- **GET** `/api/categories/:id`

#### 3.1.4 Update Category (Admin)

- **PUT** `/api/categories/:id`

#### 3.1.5 Delete Category (Admin)

- **DELETE** `/api/categories/:id`

---

### 3.2 Subcategories

Base path: `/api/subcategories`

#### 3.2.1 Create Subcategory (Admin)

- **POST** `/api/subcategories/:parentId`

**Request body**:
```json
{
  "name": "Product Line A",
  "description": "...",
  "isActive": true,
  "sortOrder": 0
}
```

#### 3.2.2 List Subcategories of Parent

- **GET** `/api/subcategories/:parentId`

---

## 4. Products

Base path: `/api/products`

### 4.1 Create Product (Admin)

- **POST** `/api/products`

**Request body (simplified)**:
```json
{
  "name": "Sample Product",
  "description": "Test product",
  "price": 100,
  "category": "<CATEGORY_ID>",
  "subcategory": "<SUBCATEGORY_ID>",
  "variants": [
    { "size": "S", "color": "Red", "price": 100, "stock": 10 },
    { "size": "M", "color": "Blue", "price": 110, "stock": 5 }
  ],
  "discountType": "percentage",  // none | percentage | flat
  "discountValue": 10,
  "offerStart": "2025-01-01T00:00:00.000Z",
  "offerEnd": "2025-01-31T23:59:59.000Z",
  "offerDescription": "New Year sale",
  "isActive": true
}
```

### 4.2 List Products

- **GET** `/api/products`
- **Auth**: Admin, Manager, Support

### 4.3 Flash Sales

- **GET** `/api/products/flash-sales`

Returns active offers (based on discount + date window).

### 4.4 Low Stock Products

- **GET** `/api/products/low-stock?threshold=5&includeInactive=false&limit=50`

### 4.5 Single Product

- **GET** `/api/products/:id`

### 4.6 Update Product

- **PUT** `/api/products/:id`

### 4.7 Delete Product

- **DELETE** `/api/products/:id`

---

## 5. Orders

Base path: `/api/orders`

### 5.1 Create Order

- **POST** `/api/orders`
- **Auth**: Admin, Manager, Support

**Request body (simplified)**:
```json
{
  "customerName": "John Doe",
  "customerEmail": "john@example.com",
  "customerPhone": "+911234567890",
  "items": [
    {
      "product": "<PRODUCT_ID>",
      "variantSize": "M",
      "variantColor": "Red",
      "quantity": 2,
      "price": 100,
      "discount": 10
    }
  ],
  "notes": "Test order",
  "status": "Pending"
}
```

### 5.2 List Orders

- **GET** `/api/orders?status=Pending`

### 5.3 Get Order by ID

- **GET** `/api/orders/:id`

### 5.4 Generate Invoice

- **GET** `/api/orders/:id/invoice`

### 5.5 Update Order Status

- **PATCH** `/api/orders/:id/status`

**Request body**:
```json
{
  "status": "Confirmed"   // Pending | Confirmed | Shipped | Delivered | Cancelled
}
```

### 5.6 Returns & Refunds

- **POST** `/api/orders/:id/return-request`
- **PATCH** `/api/orders/:id/return-approve`
- **PATCH** `/api/orders/:id/return-reject`
- **PATCH** `/api/orders/:id/refund`

Each takes `refundAmount`, `reason`, or `notes` depending on the step.

---

## 6. Payments (Razorpay)

Base path: `/api/payments`

### 6.1 Create Razorpay Order

- **POST** `/api/payments/razorpay/order`

**Request body**:
```json
{
  "orderId": "<ORDER_ID>"
}
```

**Response**:
```json
{
  "orderId": "...",
  "amount": 10000,       // in paise
  "currency": "INR",
  "razorpayOrderId": "order_ABC123",
  "keyId": "<RAZORPAY_KEY_ID>"
}
```

### 6.2 Verify Razorpay Payment

- **POST** `/api/payments/razorpay/verify`

**Request body** (from Razorpay checkout result):
```json
{
  "orderId": "<ORDER_ID>",
  "razorpay_order_id": "order_ABC123",
  "razorpay_payment_id": "pay_XXX",
  "razorpay_signature": "<signature>"
}
```

---

## 7. Tickets (Support)

Base path: `/api/tickets`

- **POST** `/api/tickets` – create ticket (Admin/Manager/Support)
- **GET** `/api/tickets` – list with filters (`status`, `priority`, `assignedTo`, `createdBy`)
- **GET** `/api/tickets/:id` – get single ticket
- **PATCH** `/api/tickets/:id/status` – update status (`Open`, `In Progress`, `Resolved`, `Closed`)
- **PATCH** `/api/tickets/:id/assign` – assign to a user

---

## 8. Coupons

Base path: `/api/coupons`

- **POST** `/api/coupons` – create coupon (Admin/Manager)
- **GET** `/api/coupons` – list coupons
- **POST** `/api/coupons/validate` – validate coupon for an order

**Validate request**:
```json
{
  "code": "NEWYEAR10",
  "orderTotal": 1000
}
```

---

## 9. Banners

Base path: `/api/banners`

- **POST** `/api/banners` – create banner (Admin/Manager)
- **GET** `/api/banners` – list banners (admin)
- **GET** `/api/banners/active` – public active banners for frontend

---

## 10. Blogs

Base path: `/api/blogs`

- **POST** `/api/blogs` – create blog (Admin/Manager)
- **GET** `/api/blogs` – list all blogs (Admin/Manager/Support)
- **GET** `/api/blogs/public` – public published blogs
- **GET** `/api/blogs/public/:slug` – public blog by slug

---

## 11. Testimonials

Base path: `/api/testimonials`

- **POST** `/api/testimonials` – create testimonial (Admin/Manager/Support)
- **GET** `/api/testimonials` – list (Admin/Manager/Support)
- **GET** `/api/testimonials/public` – public visible testimonials

---

## 12. Push Notifications (Web/Mobile)

Base path: `/api/push`

### 12.1 Save Subscription

- **POST** `/api/push/subscribe`
- **Auth**: Admin, Manager, Support

**Web subscription example**:
```json
{
  "type": "web",
  "subscription": {
    "endpoint": "https://fcm.googleapis.com/fcm/send/...",
    "keys": {
      "p256dh": "...",
      "auth": "..."
    }
  }
}
```

**Mobile subscription example**:
```json
{
  "type": "mobile",
  "deviceToken": "<FCM_DEVICE_TOKEN>",
  "platform": "android"
}
```

### 12.2 Test Push to Current User

- **POST** `/api/push/test`

**Request body (optional)**:
```json
{
  "title": "Test Notification",
  "body": "This is a test web push notification."
}
```

---

For interactive docs and trying requests directly from the browser, open **Swagger UI**:

`http://localhost:5000/api-docs`
