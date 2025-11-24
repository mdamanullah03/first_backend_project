const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: 'Inventory & Orders API',
    version: '1.0.0',
    description:
      'API documentation for auth, products, orders, payments, tickets, content, and notifications.',
  },
  servers: [
    {
      url: 'http://localhost:5000',
      description: 'Local server',
    },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', format: 'password' },
        },
      },
      LoginResponse: {
        type: 'object',
        properties: {
          message: { type: 'string' },
          token: { type: 'string' },
          user: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              email: { type: 'string' },
              role: { type: 'string' },
            },
          },
        },
      },
      OrderItemInput: {
        type: 'object',
        properties: {
          product: { type: 'string', description: 'Product ObjectId' },
          variantSize: { type: 'string' },
          variantColor: { type: 'string' },
          quantity: { type: 'number' },
          price: { type: 'number' },
          discount: { type: 'number' },
        },
      },
      CreateOrderRequest: {
        type: 'object',
        required: ['items'],
        properties: {
          customerName: { type: 'string' },
          customerEmail: { type: 'string', format: 'email' },
          customerPhone: { type: 'string' },
          items: {
            type: 'array',
            items: { $ref: '#/components/schemas/OrderItemInput' },
          },
          notes: { type: 'string' },
          status: {
            type: 'string',
            description: 'Initial status, defaults to Pending',
          },
        },
      },
      RazorpayOrderCreateRequest: {
        type: 'object',
        required: ['orderId'],
        properties: {
          orderId: { type: 'string', description: 'Order ObjectId' },
        },
      },
      RazorpayOrderCreateResponse: {
        type: 'object',
        properties: {
          orderId: { type: 'string' },
          amount: { type: 'number' },
          currency: { type: 'string' },
          razorpayOrderId: { type: 'string' },
          keyId: { type: 'string' },
        },
      },
      RazorpayVerifyRequest: {
        type: 'object',
        required: ['orderId', 'razorpay_order_id', 'razorpay_payment_id', 'razorpay_signature'],
        properties: {
          orderId: { type: 'string' },
          razorpay_order_id: { type: 'string' },
          razorpay_payment_id: { type: 'string' },
          razorpay_signature: { type: 'string' },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          message: { type: 'string' },
          error: { type: 'string' },
        },
      },
    },
  },
  security: [{ BearerAuth: [] }],
  paths: {
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Admin login',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/LoginRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Login successful',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/LoginResponse' },
              },
            },
          },
          400: { description: 'Validation error' },
          401: { description: 'Invalid credentials' },
        },
      },
    },
    '/api/orders': {
      get: {
        tags: ['Orders'],
        summary: 'List orders',
        parameters: [
          {
            name: 'status',
            in: 'query',
            required: false,
            schema: { type: 'string' },
            description: 'Filter by order status',
          },
        ],
        responses: {
          200: { description: 'List of orders' },
          401: { description: 'Unauthorized' },
        },
      },
      post: {
        tags: ['Orders'],
        summary: 'Create a new order',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateOrderRequest' },
            },
          },
        },
        responses: {
          201: { description: 'Order created' },
          400: { description: 'Validation error' },
          401: { description: 'Unauthorized' },
        },
      },
    },
    '/api/orders/{id}': {
      get: {
        tags: ['Orders'],
        summary: 'Get a single order by id',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: { description: 'Order details' },
          401: { description: 'Unauthorized' },
          404: { description: 'Order not found' },
        },
      },
    },
    '/api/orders/{id}/status': {
      patch: {
        tags: ['Orders'],
        summary: 'Update order status',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: {
                    type: 'string',
                    enum: ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'],
                  },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Order status updated' },
          400: { description: 'Validation error' },
          401: { description: 'Unauthorized' },
          404: { description: 'Order not found' },
        },
      },
    },
    '/api/payments/razorpay/order': {
      post: {
        tags: ['Payments'],
        summary: 'Create Razorpay order for existing Order',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/RazorpayOrderCreateRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Razorpay order created',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/RazorpayOrderCreateResponse' },
              },
            },
          },
          400: { description: 'Validation error' },
          401: { description: 'Unauthorized' },
          404: { description: 'Order not found' },
        },
      },
    },
    '/api/payments/razorpay/verify': {
      post: {
        tags: ['Payments'],
        summary: 'Verify Razorpay payment signature and mark order as paid',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/RazorpayVerifyRequest' },
            },
          },
        },
        responses: {
          200: { description: 'Payment verified successfully' },
          400: { description: 'Invalid signature or validation error' },
          401: { description: 'Unauthorized' },
          404: { description: 'Order not found' },
        },
      },
    },
  },
};

module.exports = swaggerDocument;
