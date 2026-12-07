import { Prisma } from '../../../generated/prisma/client';
import { prisma } from '../../lib/prisma';
import { updateProductStock, StockOrderItem } from './order-stock.service';
import { ICheckoutItem } from './order.interface';

type GetAllOrdersParams = {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
};

/**
 * BUY NOW (single product order)
 */

const createBuyNowOrder = async (
  userId: string | undefined,
  productId: string,
  quantity: number,
  name: string,
  phone: string,
  district: string,
  thana: string,
  address: string,
  note: string | undefined,
  isInsideDhaka: boolean,
  size?: string | null,
  color?: string | null,
) => {
  try {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new Error('Invalid product quantity');
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) {
      throw new Error('Product not found');
    }

    // Use special price if available
    const unitPrice = product.specialPrice ?? product.price;

    const subtotal = unitPrice * quantity;
    const shippingFee = isInsideDhaka ? 90 : 130;

    // Stock update and order creation in one transaction
    const order = await prisma.$transaction(async tx => {
      // 1. Decrease product stock
      await updateProductStock(
        tx,
        [
          {
            productId: product.id,
            quantity,
            size,
            color,
          },
        ],
        'DECREASE',
      );

      // 2. Create order
      return tx.order.create({
        data: {
          ...(userId ? { userId } : {}),

          total: subtotal + shippingFee,

          name,
          phone,
          district,
          thana,
          address,
          note: note || null,
          isInsideDhaka,
          shippingFee,

          items: {
            create: [
              {
                productId: product.id,
                name: product.name,
                price: unitPrice,
                quantity,
                size: size || null,
                color: color || null,
              },
            ],
          },
        },

        include: {
          items: true,
        },
      });
    });

    return order;
  } catch (error) {
    console.error('Create buy now order error:', error);

    throw error;
  }
};

/**
 * CART CHECKOUT (multiple product order)
 */

const checkoutCart = async (
  userId: string,
  name: string,
  phone: string,
  district: string,
  thana: string,
  address: string,
  note: string | undefined,
  isInsideDhaka: boolean,
  items: ICheckoutItem[],
) => {
  try {
    if (!items || items.length === 0) {
      throw new Error('No products selected');
    }

    // Validate quantities
    for (const item of items) {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw new Error(`Invalid quantity for ${item.name}`);
      }
    }

    const shippingFee = isInsideDhaka ? 90 : 130;

    const subtotal = items.reduce((sum, item) => {
      return sum + item.price * item.quantity;
    }, 0);

    const total = subtotal + shippingFee;

    // Stock update and order creation in one transaction
    const order = await prisma.$transaction(async tx => {
      // 1. Decrease stock for all products
      await updateProductStock(
        tx,
        items.map(item => ({
          productId: item.productId,
          quantity: item.quantity,
          size: item.size,
          color: item.color,
        })),
        'DECREASE',
      );

      // 2. Create order
      return tx.order.create({
        data: {
          userId,

          name,
          phone,
          district,
          thana,
          address,
          note: note || null,

          isInsideDhaka,
          shippingFee,
          total,

          items: {
            create: items.map(item => ({
              productId: item.productId,
              name: item.name,
              price: item.price,
              quantity: item.quantity,
              size: item.size || null,
              color: item.color || null,
            })),
          },
        },

        include: {
          items: true,
        },
      });
    });

    return order;
  } catch (error) {
    console.error('Checkout cart error:', error);

    throw error;
  }
};

/**
 * GET USER ORDERS
 */
const getUserOrders = async (userId: string) => {
  try {
    return prisma.order.findMany({
      where: { userId },

      include: {
        items: true,

        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            avatar: true,
          },
        },
      },

      orderBy: {
        createdAt: 'desc',
      },
    });
  } catch (error) {
    throw new Error('Failed to get user orders');
  }
};

/**
 * GET ALL ORDERS
 */
const getAllOrders = async ({
  page = 1,
  limit = 10,
  search = '',
  status,
}: GetAllOrdersParams = {}) => {
  try {
    const currentPage = Math.max(Number(page) || 1, 1);

    const perPage = Math.min(Math.max(Number(limit) || 10, 1), 100);

    const skip = (currentPage - 1) * perPage;

    const where: Prisma.OrderWhereInput = {};

    const searchValue = search.trim();

    if (searchValue) {
      where.OR = [
        {
          name: {
            contains: searchValue,
            mode: 'insensitive',
          },
        },
        {
          phone: {
            contains: searchValue,
            mode: 'insensitive',
          },
        },
        {
          district: {
            contains: searchValue,
            mode: 'insensitive',
          },
        },
        {
          thana: {
            contains: searchValue,
            mode: 'insensitive',
          },
        },
        {
          address: {
            contains: searchValue,
            mode: 'insensitive',
          },
        },
        {
          user: {
            name: {
              contains: searchValue,
              mode: 'insensitive',
            },
          },
        },
        {
          user: {
            email: {
              contains: searchValue,
              mode: 'insensitive',
            },
          },
        },
        {
          user: {
            phone: {
              contains: searchValue,
            },
          },
        },
      ];
    }

    if (status) {
      const validStatuses = [
        'PENDING',
        'SHIPPED',
        'DELIVERED',
        'CANCELLED',
        'PARTIAL',
        'BOOKED',
      ];

      if (!validStatuses.includes(status)) {
        throw new Error('Invalid order status');
      }

      where.status = status as Prisma.OrderWhereInput['status'];
    }

    // DATABASE QUERIES

    const [orders, total, statusCounts] = await Promise.all([
      prisma.order.findMany({
        where,

        skip,
        take: perPage,

        include: {
          items: true,

          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              avatar: true,
            },
          },
        },

        orderBy: {
          createdAt: 'desc',
        },
      }),

      prisma.order.count({
        where,
      }),

      prisma.order.groupBy({
        by: ['status'],

        _count: {
          _all: true,
        },
      }),
    ]);

    // STATUS COUNTS

    const totalPending =
      statusCounts.find(item => item.status === 'PENDING')?._count._all ?? 0;

    const totalShipped =
      statusCounts.find(item => item.status === 'SHIPPED')?._count._all ?? 0;

    const totalDelivered =
      statusCounts.find(item => item.status === 'DELIVERED')?._count._all ?? 0;

    const totalCancelled =
      statusCounts.find(item => item.status === 'CANCELLED')?._count._all ?? 0;

    const totalPartial =
      statusCounts.find(item => item.status === 'PARTIAL')?._count._all ?? 0;

    // PAGINATION

    const totalPages = Math.ceil(total / perPage);

    return {
      orders,

      meta: {
        page: currentPage,
        limit: perPage,
        total,
        totalPages,
        hasNextPage: currentPage < totalPages,
        hasPreviousPage: currentPage > 1,
      },

      summary: {
        totalOrders: total,
        totalPending,
        totalShipped,
        totalDelivered,
        totalCancelled,
        totalPartial,
      },
    };
  } catch (error) {
    console.error('Get all orders error:', error);

    throw new Error('Failed to get all orders');
  }
};

/**
 * GET SINGLE ORDER
 */
const getSingleOrder = async (orderId: string) => {
  try {
    if (!orderId) {
      throw new Error('Order ID is required');
    }

    const order = await prisma.order.findUnique({
      where: {
        id: orderId,
      },

      include: {
        items: {
          include: {
            product: true,
          },
        },

        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            avatar: true,
          },
        },
      },
    });

    if (!order) {
      throw new Error('Order not found');
    }

    return order;
  } catch (error) {
    console.error('Get single order error:', error);

    if (
      error instanceof Error &&
      ['Order ID is required', 'Order not found'].includes(error.message)
    ) {
      throw error;
    }

    throw new Error('Failed to get single order');
  }
};

const VALID_ORDER_STATUSES = [
  'PENDING',
  'BOOKED',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'PARTIAL',
] as const;

type OrderStatus = (typeof VALID_ORDER_STATUSES)[number];

// UPDATE ORDER STATUS WITH STOCK MANAGEMENT

export const updateOrderStatus = async (
  orderId: string,
  status: OrderStatus,
) => {
  try {
    // 1. Validate order ID
    if (!orderId) {
      throw new Error('Order ID is required');
    }

    // 2. Validate order status
    if (!VALID_ORDER_STATUSES.includes(status)) {
      throw new Error('Invalid order status');
    }

    // 3. Execute transaction
    const updatedOrder = await prisma.$transaction(
      async tx => {
        // Find existing order with items
        const existingOrder = await tx.order.findUnique({
          where: {
            id: orderId,
          },
          include: {
            items: true,
          },
        });

        if (!existingOrder) {
          throw new Error('Order not found');
        }

        // Same status: no stock changes
        if (existingOrder.status === status) {
          return tx.order.findUniqueOrThrow({
            where: {
              id: orderId,
            },
            include: {
              items: true,
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  phone: true,
                  avatar: true,
                },
              },
            },
          });
        }

        // Prepare stock items
        const stockItems: StockOrderItem[] = existingOrder.items.map(item => ({
          productId: item.productId,
          quantity: item.quantity,
          size: item.size,
          color: item.color,
        }));

        // Cancel order: return stock
        if (status === 'CANCELLED') {
          await updateProductStock(tx, stockItems, 'INCREASE');
        }

        // Reopen cancelled order: decrease stock again
        if (existingOrder.status === 'CANCELLED' && status !== 'CANCELLED') {
          await updateProductStock(tx, stockItems, 'DECREASE');
        }

        // Update order status
        return tx.order.update({
          where: {
            id: orderId,
          },
          data: {
            status,
          },
          include: {
            items: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                avatar: true,
              },
            },
          },
        });
      },
      {
        maxWait: 10000,
        timeout: 20000,
      },
    );

    return updatedOrder;
  } catch (error) {
    console.error('Update order status error:', error);

    if (
      error instanceof Error &&
      [
        'Order ID is required',
        'Invalid order status',
        'Order not found',
      ].includes(error.message)
    ) {
      throw error;
    }

    throw new Error(
      error instanceof Error ? error.message : 'Failed to update order status',
    );
  }
};

// UPDATE ORDER
const updateOrder = async (
  orderId: string,
  payload: Partial<{
    name: string;
    phone: string;
    district: string;
    thana: string;
    address: string;
    note: string | null;
    status: OrderStatus;
    isInsideDhaka: boolean;
  }>,
) => {
  try {
    // Validate order ID
    if (!orderId) {
      throw new Error('Order ID is required');
    }

    // Validate order status
    if (
      payload.status !== undefined &&
      !VALID_ORDER_STATUSES.includes(payload.status)
    ) {
      throw new Error('Invalid order status');
    }

    // TRANSACTION
    const updatedOrder = await prisma.$transaction(
      async tx => {
        // Find existing order
        const existingOrder = await tx.order.findUnique({
          where: {
            id: orderId,
          },
          include: {
            items: true,
          },
        });

        if (!existingOrder) {
          throw new Error('Order not found');
        }

        // Determine new status
        const newStatus = payload.status ?? existingOrder.status;

        // STOCK MANAGEMENT
        if (newStatus !== existingOrder.status) {
          const stockItems: StockOrderItem[] = existingOrder.items.map(
            item => ({
              productId: item.productId,
              quantity: item.quantity,
              size: item.size,
              color: item.color,
            }),
          );

          // Cancel order: Increase stock
          if (newStatus === 'CANCELLED') {
            await updateProductStock(tx, stockItems, 'INCREASE');
          }

          // Reopen cancelled order: Decrease stock
          if (
            existingOrder.status === 'CANCELLED' &&
            newStatus !== 'CANCELLED'
          ) {
            await updateProductStock(tx, stockItems, 'DECREASE');
          }
        }

        // DELIVERY LOCATION
        const isLocationChanged =
          payload.isInsideDhaka !== undefined &&
          payload.isInsideDhaka !== existingOrder.isInsideDhaka;

        // SHIPPING FEE
        const shippingFee = isLocationChanged
          ? payload.isInsideDhaka
            ? 90
            : 130
          : existingOrder.shippingFee;

        // CALCULATE TOTAL
        const subtotal = existingOrder.total - existingOrder.shippingFee;

        const total = isLocationChanged
          ? subtotal + shippingFee
          : existingOrder.total;

        // UPDATE ORDER
        const result = await tx.order.update({
          where: {
            id: orderId,
          },

          data: {
            ...(payload.name !== undefined && {
              name: payload.name,
            }),

            ...(payload.phone !== undefined && {
              phone: payload.phone,
            }),

            ...(payload.district !== undefined && {
              district: payload.district,
            }),

            ...(payload.thana !== undefined && {
              thana: payload.thana,
            }),

            ...(payload.address !== undefined && {
              address: payload.address,
            }),

            ...(payload.note !== undefined && {
              note: payload.note,
            }),

            ...(payload.status !== undefined && {
              status: payload.status,
            }),

            // Update delivery location and charges
            ...(isLocationChanged && {
              isInsideDhaka: payload.isInsideDhaka!,
              shippingFee,
              total,
            }),
          },

          include: {
            items: true,

            user: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                avatar: true,
              },
            },
          },
        });

        return result;
      },

      // TRANSACTION CONFIGURATION
      {
        maxWait: 10000,
        timeout: 20000,
      },
    );

    return updatedOrder;
  } catch (error) {
    console.error('Update order error:', error);

    if (
      error instanceof Error &&
      [
        'Order ID is required',
        'Order not found',
        'Invalid order status',
      ].includes(error.message)
    ) {
      throw error;
    }

    throw new Error(
      error instanceof Error ? error.message : 'Failed to update order',
    );
  }
};

// GET CUSTOMER ORDER HISTORY BY PHONE

const getCustomerOrderHistoryByPhone = async (phone: string) => {
  try {
    if (!phone) {
      throw new Error('Phone number is required');
    }

    const orders = await prisma.order.findMany({
      where: {
        phone,
      },

      include: {
        items: true,

        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            avatar: true,
          },
        },
      },

      orderBy: {
        createdAt: 'desc',
      },
    });

    if (orders.length === 0) {
      throw new Error('No orders found for this phone number');
    }

    const totalOrders = orders.length;

    const totalDelivered = orders.filter(
      order => order.status === 'DELIVERED',
    ).length;

    const totalCancelled = orders.filter(
      order => order.status === 'CANCELLED',
    ).length;

    const totalPending = orders.filter(
      order => order.status === 'PENDING',
    ).length;

    const totalShipped = orders.filter(
      order => order.status === 'SHIPPED',
    ).length;

    const totalPartial = orders.filter(
      order => order.status === 'PARTIAL',
    ).length;

    return {
      customer: {
        name: orders[0].name,
        phone: orders[0].phone,
        district: orders[0].district,
        thana: orders[0].thana,
        address: orders[0].address,
      },

      summary: {
        totalOrders,
        totalDelivered,
        totalCancelled,
        totalPending,
        totalShipped,
        totalPartial,
      },

      orders,
    };
  } catch (error) {
    console.error('Get customer order history error:', error);

    if (
      error instanceof Error &&
      [
        'Phone number is required',
        'No orders found for this phone number',
      ].includes(error.message)
    ) {
      throw error;
    }

    throw new Error('Failed to get customer order history');
  }
};

// DELETE ORDER

export const deleteOrder = async (orderId: string) => {
  try {
    if (!orderId) {
      throw new Error('Order ID is required');
    }

    const existingOrder = await prisma.order.findUnique({
      where: {
        id: orderId,
      },
    });

    if (!existingOrder) {
      throw new Error('Order not found');
    }

    await prisma.order.delete({
      where: {
        id: orderId,
      },
    });

    return {
      id: orderId,
    };
  } catch (error) {
    console.error('Delete order error:', error);

    if (
      error instanceof Error &&
      ['Order ID is required', 'Order not found'].includes(error.message)
    ) {
      throw error;
    }

    throw new Error('Failed to delete order');
  }
};

export const OrderService = {
  createBuyNowOrder,
  checkoutCart,
  getUserOrders,
  getAllOrders,
  updateOrder,
  getSingleOrder,
  getCustomerOrderHistoryByPhone,
};
