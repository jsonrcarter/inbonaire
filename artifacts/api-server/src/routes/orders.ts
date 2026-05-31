import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { db } from "../db";
import {
  businesses, users, newOrders, payments, walletTransactions,
  giftCards, poolShares, paymentPools, userNotifications,
  promoCodes, loyaltyPrograms, rewardRedemptions,
  menuItems, businessLocations, walletHolds,
  giftCardRedemptions, inventoryTransactions, challengePrizeClaims,
} from "@workspace/db";
import { eq, and, or, desc, sql, gte, lt, gt, lte, inArray, count, ne, asc, between, isNull } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { sendNotificationToUser, sendPaymentConfirmationNotification } from "../push-notifications";
import { sendNewOrderEmailToBusiness } from "../gmail";
import { syncManager } from "../sync-manager";
import { PRICING, getPlatformFeePercent, calculateInPersonFee, calculateOnlineOrderFees, calculatePlatformFee, calculateConsumerServiceFee } from "../shared/pricing";
import { isBusinessActive, acquirePaymentLock, releasePaymentLock } from "./shared";
import { deductMenuStockInTx } from "./order-utils";
import { z } from "zod";

export function registerOrderRoutes(app: Express): void {
  // Order processing API routes
  app.post('/api/orders', authMiddleware, async (req, res) => {
    let validatedLoyaltyRewardId: number | null = null;
    let orderCreated = false;
    try {
      const { businessId, items, serviceType: rawServiceType, specialInstructions, deliveryAddress, isGroupOrder, maxGroupSize, paymentMethod, poolMembers, priority, tableId, locationId, promoCodeId, promoDealId, promoCodeStr, status: requestedStatus, orderType, idempotencyKey, splitPayments, poolShareId, poolShareCode, giftCardCode, giftCardAmount, loyaltyRewardId, customerId: posCustomerId } = req.body;

      // POS screens send `orderType` (e.g. 'DINE-IN', 'RETAIL_POS') but the DB
      // column is `serviceType`. Derive serviceType from orderType when absent so
      // all POS payment methods (cash, card, wallet) succeed without a schema error.
      const serviceType: string = rawServiceType ?? (() => {
        const t = String(orderType ?? '').toUpperCase().replace(/-/g, '_');
        if (t === 'DINE_IN') return 'DINE_IN';
        if (t === 'PICKUP' || t === 'TAKEOUT') return 'PICKUP';
        if (t === 'DELIVERY') return 'DELIVERY';
        if (t === 'SERVICE') return 'SERVICE';
        return 'PICKUP'; // safe default for RETAIL_POS, EVENT_TICKET, and any unknown type
      })();

      if (!businessId || !items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Business ID and items are required' });
      }

      if (idempotencyKey) {
        const existing = await db.select().from(newOrders)
          .where(and(eq(newOrders.userId, req.user!.id), eq(newOrders.idempotencyKey, idempotencyKey)))
          .limit(1);
        if (existing.length > 0) {
          return res.json(existing[0]);
        }
      }

      // Validate stock availability before accepting order — collect ALL unavailable
      // items before returning so the customer can see every problem at once.
      const stockErrors: Array<{ name: string; itemId: any; code: string; available?: number; requested?: number }> = [];
      for (const item of items) {
        if (item.inventoryItemId) {
          const invItem = await storage.getInventoryItem(businessId, item.inventoryItemId!);
          if (!invItem) {
            return res.status(400).json({ error: `Inventory item ${item.inventoryItemId} not found` });
          }
          if (invItem.currentStock !== null && invItem.currentStock !== undefined && invItem.currentStock < item.quantity) {
            stockErrors.push({
              name: invItem.name,
              itemId: item.inventoryItemId,
              code: 'INSUFFICIENT_STOCK',
              available: invItem.currentStock,
              requested: item.quantity,
            });
          }
          continue;
        }
        // Retail / product-based order: item.itemId is a product ID, not a menu item ID.
        // Skip the menu item lookup and instead validate via the products table.
        if (item.itemId && !item.id) {
          const product = await storage.getProduct(businessId, Number(item.itemId));
          if (!product) {
            return res.status(400).json({ error: `Product ${item.itemId} not found` });
          }
          if (!product.inStock) {
            stockErrors.push({ name: product.name, itemId: item.itemId, code: 'OUT_OF_STOCK' });
          } else if (product.stockQuantity !== null && product.stockQuantity !== undefined && product.stockQuantity < item.quantity) {
            stockErrors.push({
              name: product.name,
              itemId: item.itemId,
              code: 'INSUFFICIENT_STOCK',
              available: product.stockQuantity,
              requested: item.quantity,
            });
          }
          continue;
        }
        const menuItem = await storage.getMenuItem(item.id);
        if (!menuItem) {
          return res.status(400).json({ error: `Menu item ${item.id} not found` });
        }
        // Reject if the item is explicitly marked out-of-stock
        if (menuItem.inStock === false) {
          stockErrors.push({ name: menuItem.name, itemId: item.id, code: 'OUT_OF_STOCK' });
          continue;
        }
        // For MANUAL quantity mode: treat null/0 availableQuantity as out of stock
        const isManualQty = menuItem.quantityMode === 'MANUAL';
        if (isManualQty && (menuItem.availableQuantity === null || menuItem.availableQuantity === undefined || menuItem.availableQuantity <= 0)) {
          stockErrors.push({ name: menuItem.name, itemId: item.id, code: 'OUT_OF_STOCK' });
          continue;
        }
        if (menuItem.availableQuantity !== null && menuItem.availableQuantity !== undefined) {
          if (menuItem.availableQuantity < item.quantity) {
            stockErrors.push({
              name: menuItem.name,
              itemId: item.id,
              code: 'INSUFFICIENT_STOCK',
              available: menuItem.availableQuantity,
              requested: item.quantity,
            });
          }
        }
      }
      if (stockErrors.length > 0) {
        const allOutOfStock = stockErrors.every(e => e.code === 'OUT_OF_STOCK');
        const names = stockErrors.map(e => `"${e.name}"`).join(', ');
        const errorMsg = stockErrors.length === 1
          ? (stockErrors[0].code === 'OUT_OF_STOCK'
              ? `${names} is currently out of stock.`
              : `Not enough stock for ${names}. Only ${stockErrors[0].available} available.`)
          : `${stockErrors.length} items are unavailable: ${names}. Please remove them from your cart and try again.`;
        return res.status(409).json({
          error: errorMsg,
          code: allOutOfStock ? 'OUT_OF_STOCK' : 'INSUFFICIENT_STOCK',
          outOfStockItems: stockErrors,
        });
      }

      for (const item of items) {
        if (item.inventoryItemId) {
          const invItem = await storage.getInventoryItem(businessId, item.inventoryItemId!);
          if (invItem && invItem.ageRestricted) {
            if (!item.ageVerified) {
              return res.status(400).json({
                error: `Age verification required for "${invItem.name}". This item is restricted to ${invItem.minimumAge || 18}+ customers.`,
                code: 'AGE_VERIFICATION_REQUIRED',
                itemId: item.inventoryItemId,
                minimumAge: invItem.minimumAge || 18
              });
            }
            const staffUserId = req.user!.id;
            const bizOwner = await storage.getBusinessByOwnerId(staffUserId);
            const isStaff = bizOwner?.id === businessId || await storage.getBusinessEmployeeByUserId(businessId, staffUserId);
            if (!isStaff) {
              return res.status(403).json({
                error: 'Only authorized staff can verify age-restricted items',
                code: 'AGE_VERIFICATION_UNAUTHORIZED'
              });
            }
          }
        }

        if (item.itemId && orderType === 'RETAIL_POS') {
          const product = await storage.getProduct(businessId, Number(item.itemId));
          if (product && product.isAgeRestricted) {
            if (!item.ageVerified) {
              return res.status(400).json({
                error: `Age verification required for "${product.name}". This item is restricted to ${product.minimumAge || 18}+ customers.`,
                code: 'AGE_VERIFICATION_REQUIRED',
                itemId: item.itemId,
                minimumAge: product.minimumAge || 18
              });
            }
            const staffUserId = req.user!.id;
            const bizOwner = await storage.getBusinessByOwnerId(staffUserId);
            const isStaff = bizOwner?.id === businessId || await storage.getBusinessEmployeeByUserId(businessId, staffUserId);
            if (!isStaff) {
              return res.status(403).json({
                error: 'Only authorized staff can verify age-restricted items',
                code: 'AGE_VERIFICATION_UNAUTHORIZED'
              });
            }
          }
        }
      }

      // Calculate totals
      let subtotal = 0;
      let taxableSubtotal = 0; // only items not marked EXEMPT
      for (const item of items) {
        if (item.inventoryItemId) {
          const amt = parseFloat(item.price || '0') * item.quantity;
          subtotal += amt;
          taxableSubtotal += amt; // inventory items taxable by default
          continue;
        }
        // Retail / product-based orders: item.itemId holds a product ID, not a menu item ID.
        if (item.itemId && !item.id) {
          // Always fetch product from DB — price may come from client (POS) but taxCategory must be authoritative
          const product = await storage.getProduct(businessId, Number(item.itemId));
          if (!product) {
            return res.status(400).json({ error: `Product ${item.itemId} not found` });
          }
          const amt = (item.price !== undefined && item.price !== null && item.price !== '')
            ? parseFloat(item.price) * item.quantity
            : parseFloat(product.price || '0') * item.quantity;
          subtotal += amt;
          // Always use authoritative taxCategory from DB for security; never trust client payload
          if (product.taxCategory !== 'EXEMPT') taxableSubtotal += amt;
          continue;
        }
        const menuItem = await storage.getMenuItem(item.id);
        if (!menuItem) {
          // Item not found as a menu item — try looking it up as a product (SHOP items use item.id path).
          // This handles consumer checkout where cart sends `id` for both menu items and products.
          if (item.price !== undefined && item.price !== null && item.price !== '') {
            const product = await storage.getProduct(businessId, item.id).catch(() => null);
            const amt = parseFloat(item.price) * item.quantity;
            subtotal += amt;
            // Use DB taxCategory if product found; default to TAXABLE for unknown/POS items
            if (!product || product.taxCategory !== 'EXEMPT') taxableSubtotal += amt;
            continue;
          }
          return res.status(400).json({ error: `Menu item ${item.id} not found` });
        }
        const menuItemAmt = parseFloat(menuItem.price.replace('$', '')) * item.quantity;
        subtotal += menuItemAmt;
        // Use authoritative taxCategory from DB for security
        if (menuItem.taxCategory !== 'EXEMPT') taxableSubtotal += menuItemAmt;
      }

      // Enforce minimum order amount
      if (subtotal < PRICING.MINIMUM_ORDER_AMOUNT) {
        return res.status(400).json({ 
          error: `Minimum order amount is $${PRICING.MINIMUM_ORDER_AMOUNT.toFixed(2)}`,
          minimumAmount: PRICING.MINIMUM_ORDER_AMOUNT,
          currentSubtotal: subtotal
        });
      }

      const business = await storage.getBusiness(businessId);

      // Block orders for businesses with inactive subscriptions (shared helper — includes isActive/suspension check)
      if (business && !isBusinessActive(business)) {
        return res.status(403).json({ error: "This business is not currently accepting orders" });
      }

      // Delivery distance validation (when customer coordinates are available)
      if (serviceType === 'DELIVERY' && business?.deliveryRadius) {
        const deliveryAddrPayload = req.body.deliveryAddress as { address?: string; latitude?: number; longitude?: number } | undefined;
        const custLat = typeof deliveryAddrPayload?.latitude === 'number' ? deliveryAddrPayload.latitude : NaN;
        const custLon = typeof deliveryAddrPayload?.longitude === 'number' ? deliveryAddrPayload.longitude : NaN;
        const bizLat = parseFloat(business.latitude ?? '');
        const bizLon = parseFloat(business.longitude ?? '');
        if (isFinite(custLat) && isFinite(custLon) && isFinite(bizLat) && isFinite(bizLon)) {
          const R = 6371;
          const dLat = ((custLat - bizLat) * Math.PI) / 180;
          const dLon = ((custLon - bizLon) * Math.PI) / 180;
          const a = Math.sin(dLat / 2) ** 2 + Math.cos((bizLat * Math.PI) / 180) * Math.cos((custLat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
          const distanceKm = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          if (distanceKm > Number(business.deliveryRadius)) {
            return res.status(400).json({
              error: `Your address is ${distanceKm.toFixed(1)} km away, outside this business's ${business.deliveryRadius} km delivery range.`,
              code: 'DELIVERY_OUT_OF_RANGE',
              distanceKm: parseFloat(distanceKm.toFixed(2)),
              deliveryRadius: business.deliveryRadius,
            });
          }
        }
      }

      const taxRateEnabled = business?.taxRateEnabled === true;
      const businessTaxRate = taxRateEnabled && business?.taxRate ? parseFloat(business.taxRate) : 0;
      const taxInclusive = taxRateEnabled && business?.taxInclusive === true;
      // Compute taxAmount before snapshot so we can capture the actual charged amount
      const taxAmountRaw = taxInclusive
        ? (businessTaxRate > 0 ? taxableSubtotal * businessTaxRate / (1 + businessTaxRate) : 0)
        : taxableSubtotal * businessTaxRate;
      const taxAmount = Math.round(taxAmountRaw * 100) / 100;
      // Include taxable/exempt subtotals in snapshot for accurate per-item analytics (not order-level approximation)
      const exemptSubtotal = Math.max(0, subtotal - taxableSubtotal);
      const taxSnapshot = taxRateEnabled && businessTaxRate > 0
        ? { name: business?.taxLabel || 'Tax', rate: businessTaxRate, amount: taxAmount, taxableSubtotal: Math.round(taxableSubtotal * 100) / 100, exemptSubtotal: Math.round(exemptSubtotal * 100) / 100 }
        : null;
      const deliveryFee = serviceType === 'DELIVERY' ? (parseFloat(business?.deliveryFee || '0')) : 0;

      let promoDiscountAmount = 0;
      let validatedPromoCodeId: number | null = null;
      if (promoCodeId && promoCodeStr) {
        const promoCode = await storage.getPromoCodeById(promoCodeId);
        if (promoCode && promoCode.isActive && promoCode.code.toUpperCase() === String(promoCodeStr).toUpperCase()) {
          const now = new Date();
          const validFrom = promoCode.validFrom ? new Date(promoCode.validFrom) : null;
          const validUntil = promoCode.validUntil ? new Date(promoCode.validUntil) : null;
          const withinDates = (!validFrom || validFrom <= now) && (!validUntil || validUntil >= now);
          const withinUsageLimit = !promoCode.usageLimit || promoCode.usageCount < promoCode.usageLimit;
          const matchesBusiness = !promoCode.businessId || promoCode.businessId === businessId;
          const meetsMinOrder = !promoCode.minOrderAmount || subtotal >= Number(promoCode.minOrderAmount);

          let withinPerUserLimit = true;
          if (promoCode.perUserLimit) {
            const userUsageCount = await storage.getPromoCodeUserUsageCount(promoCode.id, req.user!.id);
            if (userUsageCount >= promoCode.perUserLimit) {
              withinPerUserLimit = false;
            }
          }

          if (withinDates && withinUsageLimit && matchesBusiness && meetsMinOrder && withinPerUserLimit) {
            if (promoCode.type === 'PERCENTAGE') {
              promoDiscountAmount = subtotal * (Number(promoCode.value) / 100);
              if (promoCode.maxDiscount && promoDiscountAmount > Number(promoCode.maxDiscount)) {
                promoDiscountAmount = Number(promoCode.maxDiscount);
              }
            } else {
              promoDiscountAmount = Math.min(Number(promoCode.value), subtotal);
            }
            validatedPromoCodeId = promoCode.id;
          }
        }
      } else if (promoDealId && promoCodeStr) {
        const deals = await storage.getDealsByBusiness(businessId);
        const deal = deals.find((d: any) => d.id === promoDealId && d.isActive !== false);
        if (deal && deal.discount) {
          const now = new Date();
          const validUntil = deal.validUntil ? new Date(deal.validUntil) : null;
          if (validUntil && validUntil < now) {
            return res.status(400).json({
              message: "This special offer has expired and is no longer available."
            });
          }
          if (!validUntil || validUntil >= now) {
            const discountStr = deal.discount || '';
            if (discountStr.includes('%')) {
              const percent = parseFloat(discountStr.replace(/[^0-9.]/g, ''));
              promoDiscountAmount = subtotal * (percent / 100);
            } else {
              promoDiscountAmount = Math.min(parseFloat(discountStr.replace(/[^0-9.]/g, '')) || 0, subtotal);
            }
          }
        }
      }
      
      // Calculate fees using tiered pricing model
      const isInPersonPayment = paymentMethod === 'cash';
      let transactionFee: number;
      let consumerServiceFee = 0;
      let platformFeePercent = 0;
      let platformFeeAmount = 0;

      if (isInPersonPayment) {
        transactionFee = calculateInPersonFee(subtotal + deliveryFee);
      } else {
        const fees = calculateOnlineOrderFees(subtotal);
        platformFeePercent = fees.platformFeePercent;
        platformFeeAmount = fees.platformFeeAmount;
        consumerServiceFee = fees.consumerServiceFee;
        transactionFee = 0;
      }
      
      let giftCardDiscount = 0;
      let validatedGiftCard: { id: number; balance: string; businessId: number; status: string } | null = null;
      if (giftCardCode && giftCardAmount && parseFloat(giftCardAmount) > 0) {
        const card = await storage.getGiftCardByCode(giftCardCode.trim().toUpperCase());
        if (!card) {
          return res.status(400).json({ error: 'Gift card not found' });
        }
        if (card.status === 'FULLY_REDEEMED' || card.status === 'EXPIRED' || card.status === 'CANCELLED') {
          return res.status(400).json({ error: 'This gift card cannot be used' });
        }
        if (card.expiresAt && new Date(card.expiresAt) < new Date()) {
          await storage.updateGiftCard(card.id, { status: 'EXPIRED' });
          return res.status(400).json({ error: 'This gift card has expired' });
        }
        if (card.businessId !== businessId) {
          return res.status(400).json({ error: 'This gift card is for a different business' });
        }
        const cardBalance = parseFloat(card.balance);
        const orderOutstanding = Math.max(0, subtotal + (taxInclusive ? 0 : taxAmount) + deliveryFee + transactionFee + consumerServiceFee - promoDiscountAmount);
        giftCardDiscount = Math.min(cardBalance, orderOutstanding);
        validatedGiftCard = card;
      }

      let loyaltyDiscount = 0;
      if (loyaltyRewardId) {
        try {
          const [claimed] = await db.update(rewardRedemptions)
            .set({ status: 'APPLIED' })
            .where(
              and(
                eq(rewardRedemptions.id, loyaltyRewardId),
                eq(rewardRedemptions.userId, req.user!.id),
                eq(rewardRedemptions.businessId, businessId),
                eq(rewardRedemptions.status, 'PENDING')
              )
            )
            .returning();
          if (claimed) {
            const rewardValue = parseFloat(claimed.rewardValue || '0');
            if (claimed.rewardType === 'DISCOUNT_PERCENT') {
              loyaltyDiscount = subtotal * (rewardValue / 100);
            } else {
              loyaltyDiscount = Math.min(rewardValue, subtotal);
            }
            validatedLoyaltyRewardId = claimed.id;
          }
        } catch (loyaltyErr) {
          logger.warn('Failed to validate loyalty reward:', loyaltyErr);
        }
      }

      // For inclusive tax the charge is already embedded in item prices — don't add taxAmount again
      const taxAddOn = taxInclusive ? 0 : taxAmount;
      const totalAmount = Math.max(0, subtotal + taxAddOn + deliveryFee + transactionFee + consumerServiceFee - promoDiscountAmount - giftCardDiscount - loyaltyDiscount);

      const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
      const groupOrderToken = isGroupOrder ? Math.random().toString(36).substr(2, 12).toUpperCase() : null;

      let walletPaymentProcessed = false;
      let order: any;

      // For SERVICE POS orders: verify staff authorization before allowing customer wallet debit
      let posWalletCustomerId: number | null = null;
      if (paymentMethod === 'wallet' && posCustomerId && orderType === 'SERVICE') {
        const customerIdNum = parseInt(posCustomerId as string);
        if (!isNaN(customerIdNum)) {
          const actorRole = req.user?.role;
          const isPrivilegedActor = actorRole ? ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'].includes(actorRole) : false;
          if (isPrivilegedActor) {
            // SUPERADMIN may debit any customer; others must be staff/owner of the specific business
            if (actorRole === 'SUPERADMIN') {
              posWalletCustomerId = customerIdNum;
            } else {
              const bizOwner = await storage.getBusinessByOwner(req.user!.id);
              const isEmployee = await storage.getBusinessEmployeeByUserId(parseInt(businessId), req.user!.id);
              if ((bizOwner && bizOwner.id === parseInt(businessId)) || isEmployee) {
                posWalletCustomerId = customerIdNum;
              } else {
                return res.status(403).json({ error: 'Not authorized to charge a customer wallet for this business' });
              }
            }
          }
        }
      }

      if (paymentMethod === 'wallet') {
        order = await db.transaction(async (tx) => {
          // Use customer's wallet for authorized POS SERVICE orders; otherwise use the actor's wallet
          const walletUserId = posWalletCustomerId ?? req.user!.id;

          const [lockedUser] = await tx.select().from(users).where(eq(users.id, walletUserId)).for('update');
          if (!lockedUser) throw new Error('USER_NOT_FOUND');

          const activeHoldRows = await tx.select().from(walletHolds)
            .where(and(eq(walletHolds.userId, walletUserId), eq(walletHolds.status, 'ACTIVE')));
          const totalHeld = activeHoldRows.reduce((s: number, h: any) => s + parseFloat(h.amount || '0'), 0);

          const walletBalance = parseFloat(lockedUser.walletBalance || '0');
          const availableBalance = walletBalance - totalHeld;
          if (availableBalance < totalAmount) {
            throw new Error(`INSUFFICIENT_BALANCE:${availableBalance}`);
          }

          const newBalance = walletBalance - totalAmount;
          await tx.update(users)
            .set({ walletBalance: newBalance.toFixed(2) })
            .where(eq(users.id, walletUserId));

          // Validate + deduct menu item stock atomically before committing the order.
          // Throws a typed stockError if any item is out of stock, rolling back the tx.
          await deductMenuStockInTx(tx, items);

          const [createdOrder] = await tx.insert(newOrders).values({
            userId: req.user!.id,
            businessId,
            orderNumber,
            serviceType: serviceType as any,
            subtotal: subtotal.toFixed(2),
            taxAmount: taxAmount.toFixed(2),
            taxSnapshot,
            deliveryFee: deliveryFee.toFixed(2),
            transactionFee: (transactionFee + consumerServiceFee).toFixed(2),
            totalAmount: totalAmount.toFixed(2),
            paymentMethod: paymentMethod || 'wallet',
            specialInstructions,
            deliveryAddress,
            isGroupOrder: !!isGroupOrder,
            groupOrderToken,
            maxGroupSize: maxGroupSize || 10,
            isRush: priority === 'RUSH',
            tableId: tableId || null,
            locationId: locationId || null,
            status: (() => {
              if (!requestedStatus) return 'PENDING';
              if (requestedStatus === 'COMPLETED') {
                const isBusinessActor = !!(req.user && req.user?.role && ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'].includes(req.user?.role));
                return isBusinessActor ? 'COMPLETED' : 'PENDING';
              }
              return requestedStatus;
            })(),
            paymentStatus: 'PAID',
            items: items.map((item: any) => ({
              itemId: item.id || item.itemId,
              name: item.name,
              price: item.price,
              quantity: item.quantity,
              inventoryItemId: item.inventoryItemId || null,
              ageVerified: item.ageVerified || false,
            })),
            idempotencyKey: idempotencyKey || null,
          } as any).returning();

          // Insert wallet debit tx here (after order creation) so we can store orderId
          await tx.insert(walletTransactions).values({
            userId: walletUserId,
            type: 'DEBIT',
            amount: totalAmount.toFixed(2),
            description: posWalletCustomerId
              ? `Service POS payment at business #${businessId}`
              : `Order payment #${orderNumber}`,
            balanceBefore: walletBalance.toFixed(2),
            balanceAfter: newBalance.toFixed(2),
            orderId: createdOrder.id,
            createdAt: new Date()
          });

          if (validatedGiftCard && giftCardDiscount > 0) {
            const gcBalance = parseFloat(validatedGiftCard.balance);
            const newGcBalance = (gcBalance - giftCardDiscount).toFixed(2);
            const newGcStatus = parseFloat(newGcBalance) <= 0 ? 'FULLY_REDEEMED' : 'PARTIALLY_REDEEMED';
            await tx.update(giftCards).set({ balance: newGcBalance, status: newGcStatus }).where(eq(giftCards.id, validatedGiftCard.id));
            await tx.insert(giftCardRedemptions).values({
              giftCardId: validatedGiftCard.id,
              orderId: createdOrder.id,
              userId: req.user!.id,
              amount: giftCardDiscount.toFixed(2),
              balanceBefore: gcBalance.toFixed(2),
              balanceAfter: newGcBalance,
            });
          }

          return createdOrder;
        });
        walletPaymentProcessed = true;
        orderCreated = true;
      } else {
        const mappedItems = items.map((item: any) => ({
          itemId: item.id || item.itemId,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          inventoryItemId: item.inventoryItemId || null,
          ageVerified: item.ageVerified || false,
        }));

        const enrichedSpecialInstructions = paymentMethod === 'split' && splitPayments
          ? JSON.stringify({ splitPayments, originalInstructions: specialInstructions || '' })
          : specialInstructions;

        const orderData = {
          userId: req.user!.id,
          businessId,
          orderNumber,
          serviceType,
          subtotal: subtotal.toFixed(2),
          taxAmount: taxAmount.toFixed(2),
          taxSnapshot,
          deliveryFee: deliveryFee.toFixed(2),
          transactionFee: (transactionFee + consumerServiceFee).toFixed(2),
          totalAmount: totalAmount.toFixed(2),
          paymentMethod: paymentMethod || 'wallet',
          tipAmount: req.body.tipAmount || '0.00',
          specialInstructions: enrichedSpecialInstructions,
          deliveryAddress,
          isGroupOrder: !!isGroupOrder,
          groupOrderToken,
          maxGroupSize: maxGroupSize || 10,
          isRush: priority === 'RUSH',
          tableId: tableId || null,
          locationId: locationId || null,
          poolId: poolShareId || null,
          items: mappedItems,
          status: (() => {
            if (!requestedStatus) return 'PENDING';
            if (requestedStatus === 'COMPLETED') {
              const isBusinessActor = !!(req.user && req.user?.role && ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'].includes(req.user?.role));
              return isBusinessActor ? 'COMPLETED' : 'PENDING';
            }
            return requestedStatus;
          })(),
          paymentStatus: 'PENDING',
          idempotencyKey: idempotencyKey || null,
        };
        // Validate + deduct menu item stock and insert the order in a single transaction
        // so a stock-check failure rolls back both writes atomically (no order created,
        // no stock consumed). Throws a typed stockError on insufficient/out-of-stock items.
        order = await db.transaction(async (tx) => {
          await deductMenuStockInTx(tx, items);
          const [createdOrder] = await tx.insert(newOrders).values({
            ...orderData,
            createdAt: new Date(),
            updatedAt: new Date(),
          } as any).returning();
          return createdOrder;
        });
        orderCreated = true;

        if (validatedGiftCard && giftCardDiscount > 0) {
          const gcBalance = parseFloat(validatedGiftCard.balance);
          const newGcBalance = (gcBalance - giftCardDiscount).toFixed(2);
          const newGcStatus = parseFloat(newGcBalance) <= 0 ? 'FULLY_REDEEMED' : 'PARTIALLY_REDEEMED';
          await storage.updateGiftCard(validatedGiftCard.id, { balance: newGcBalance, status: newGcStatus });
          await storage.createGiftCardRedemption({
            giftCardId: validatedGiftCard.id,
            orderId: order.id,
            userId: req.user!.id,
            amount: giftCardDiscount.toFixed(2),
            balanceBefore: gcBalance.toFixed(2),
            balanceAfter: newGcBalance,
          });
        }
      }
      
      // Create order items and track order counts for Popular tag
      for (const item of items) {
        await storage.createOrderItem({
          orderId: order.id,
          menuItemId: item.inventoryItemId ? null : item.id,
          quantity: item.quantity,
          price: item.price,
          specialInstructions: item.specialInstructions || item.notes || undefined
        });
        
        if (item.inventoryItemId) {
          continue;
        }

        // Increment the order count for this menu item (for automatic Popular tag calculation)
        await storage.incrementMenuItemOrderCount(item.id, item.quantity);
        
        // Stock was already atomically deducted inside deductMenuStockInTx
        // before the order was committed. No further deduction needed here.
      }
      
      const orderStatus = order.status || 'PENDING';
      const posActorId: number | null = req.user?.id ?? null;
      const posOrderRef = `Order #${order.orderNumber || order.id}`;
      if (orderStatus === 'COMPLETED') {
        for (const item of items) {
          if (item.inventoryItemId) {
            try {
              const invItem = await storage.getInventoryItem(businessId, item.inventoryItemId!);
              if (invItem && invItem.currentStock !== null && invItem.currentStock !== undefined) {
                const qty = item.quantity || 1;
                const newStock = Math.max(0, (invItem.currentStock || 0) - qty);
                await storage.updateInventoryItem(item.inventoryItemId, { currentStock: newStock });
                await db.insert(inventoryTransactions).values({
                  itemId: item.inventoryItemId,
                  businessId,
                  quantity: -qty,
                  transactionType: 'SALE',
                  performedBy: posActorId,
                  notes: 'POS sale',
                  reference: posOrderRef,
                  transactionDate: new Date(),
                });
              }
            } catch (invError) {
              logger.warn(`Failed to decrement inventory stock for item ${item.inventoryItemId}:`, invError);
            }
          }
        }
      }

      // Recalculate which item is "Popular" for this business (max 1 per business)
      await storage.recalculatePopularItems(businessId);

      // If pool payment mode, create pool share and add linked participants
      let poolShare = null;
      if (paymentMethod === 'pool' && poolMembers && Array.isArray(poolMembers)) {
        const poolCode = Math.random().toString(36).substr(2, 8).toUpperCase();
        const qrCode = `POOL-${order.id}-${poolCode}`;
        
        poolShare = await storage.createPoolShare({
          orderId: order.id,
          businessId,
          creatorId: req.user!.id,
          poolCode,
          qrCode,
          status: 'OPEN',
          totalAmount: totalAmount.toFixed(2),
          maxParticipants: Math.max(poolMembers.length, 10)
        });

        const addedUserIds = new Set<number>();
        
        // Always add creator as first participant
        await storage.addPoolParticipant({
          poolId: poolShare.id,
          userId: req.user!.id,
          amountContributed: (poolMembers[0]?.contribution || 0).toString(),
          isPaid: poolMembers[0]?.paid || false
        });
        addedUserIds.add(req.user!.id);

        // Add linked participants (skip first entry as that's the creator)
        for (let i = 1; i < poolMembers.length; i++) {
          const member = poolMembers[i];
          
          // Only add if linkedUserId exists and not already added
          if (member.linkedUserId && !addedUserIds.has(member.linkedUserId)) {
            await storage.addPoolParticipant({
              poolId: poolShare.id,
              userId: member.linkedUserId,
              amountContributed: (member.contribution || 0).toString(),
              isPaid: member.paid || false
            });
            addedUserIds.add(member.linkedUserId);
          }
        }
      }

      if (validatedPromoCodeId && promoDiscountAmount > 0) {
        try {
          await storage.incrementPromoCodeUsage(validatedPromoCodeId);
          await storage.recordPromoCodeUsage({
            promoCodeId: validatedPromoCodeId,
            userId: req.user!.id,
            orderId: order.id,
            discountApplied: promoDiscountAmount.toFixed(2)
          });
          if (promoCodeStr) {
            await db.update(challengePrizeClaims)
              .set({ status: 'REDEEMED', claimedAt: new Date() })
              .where(
                and(
                  eq(challengePrizeClaims.promoCode, String(promoCodeStr).toUpperCase()),
                  eq(challengePrizeClaims.userId, req.user!.id),
                  eq(challengePrizeClaims.prizeType, 'PROMO_CODE'),
                  eq(challengePrizeClaims.status, 'AWARDED')
                )
              );
          }
        } catch (promoErr) {
          logger.warn('Failed to record promo code usage:', promoErr);
        }
      }

      if (validatedLoyaltyRewardId && loyaltyDiscount > 0) {
        try {
          await db.update(rewardRedemptions)
            .set({ orderId: order.id })
            .where(eq(rewardRedemptions.id, validatedLoyaltyRewardId));
        } catch (loyaltyErr) {
          logger.warn(`Failed to link loyalty reward ${validatedLoyaltyRewardId} to order:`, loyaltyErr);
        }
      }

      try {
        if (business && business.ownerId) {
          const businessOwner = await storage.getUser(business.ownerId);
          if (businessOwner?.email) {
            const customerUser = await storage.getUser(req.user!.id);
            const customerName = customerUser?.fullName || customerUser?.username || 'Customer';
            sendNewOrderEmailToBusiness(businessOwner.email, {
              id: order.id,
              orderNumber: order.orderNumber || orderNumber,
              totalAmount: order.totalAmount || totalAmount.toFixed(2),
              items: items,
              serviceType: serviceType,
              specialInstructions: specialInstructions,
              createdAt: order.createdAt || new Date(),
            }, business.name, customerName).catch((emailErr: unknown) => {
              logger.error('Failed to send new order email to business:', emailErr);
            });
          }
        }
      } catch (emailError) {
        logger.error('Failed to prepare new order email to business:', emailError);
      }

      syncManager.syncOrderCreated(order);

      return res.json({ 
        order,
        groupOrderToken: groupOrderToken,
        poolShare: poolShare ? { id: poolShare.id, code: poolShare.poolCode } : undefined
      });
    } catch (error: any) {
      if (validatedLoyaltyRewardId && !orderCreated) {
        try {
          await db.update(rewardRedemptions)
            .set({ status: 'PENDING' })
            .where(and(
              eq(rewardRedemptions.id, validatedLoyaltyRewardId),
              eq(rewardRedemptions.status, 'APPLIED')
            ));
          logger.info(`Rolled back loyalty reward ${validatedLoyaltyRewardId} to PENDING (order was not created)`);
        } catch (rollbackErr) {
          logger.error(`Failed to rollback loyalty reward ${validatedLoyaltyRewardId}:`, rollbackErr);
        }
      }
      if (error?.message === 'USER_NOT_FOUND') {
        return res.status(404).json({ error: 'User not found' });
      }
      if (error?.message?.startsWith('INSUFFICIENT_BALANCE:')) {
        const balance = error.message.split(':')[1];
        return res.status(400).json({
          error: 'Insufficient wallet balance',
          currentBalance: parseFloat(balance),
        });
      }
      if (error?.stockError === true) {
        return res.status(409).json({
          error: error.message,
          code: error.code,
          itemId: error.itemId,
          ...(error.available !== undefined && { available: error.available }),
          ...(error.requested !== undefined && { requested: error.requested }),
        });
      }
      logRouteError('Error creating order', error, req);
      return res.status(500).json({ error: 'Failed to create order' });
    }
  });

  // Check wallet balance before paying for an order (consumer orders are wallet-only)
  app.post('/api/orders/:orderId/payment-intent', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId as string);
      if (isNaN(orderId)) return res.status(400).json({ error: 'Invalid order ID' });

      const order = await storage.getOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      if (order.userId !== req.user!.id) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const availableBalance = await storage.getUserAvailableBalance(req.user!.id);
      const orderTotal = parseFloat(order.totalAmount || '0');

      return res.json({
        walletBalance: availableBalance,
        orderTotal,
        sufficient: availableBalance >= orderTotal,
        paymentMethod: 'wallet'
      });
    } catch (error) {
      logRouteError('Error checking wallet balance for order', error, req);
      return res.status(500).json({ error: 'Failed to check wallet balance' });
    }
  });

  // Pay for order — deducts from consumer's inWallet balance (wallet-only for consumers)
  app.post('/api/orders/:orderId/confirm-payment', authMiddleware, async (req, res) => {
    const lockKey = `confirm-payment-${req.params.orderId as string}`;
    if (!acquirePaymentLock(lockKey)) {
      return res.status(429).json({ error: 'Payment confirmation already in progress' });
    }
    try {
      const orderId = parseInt(req.params.orderId as string);
      if (isNaN(orderId)) return res.status(400).json({ error: 'Invalid order ID' });

      const order = await storage.getOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      if (order.userId !== req.user!.id) {
        return res.status(403).json({ error: 'Access denied' });
      }

      if (order.paymentStatus === 'PAID') {
        return res.json({ success: true, order });
      }

      const orderTotal = parseFloat(order.totalAmount || '0');
      const orderSubtotal = parseFloat(order.subtotal || '0');
      const { amount: platformFee } = calculatePlatformFee(orderSubtotal);
      const merchantAmount = orderSubtotal - platformFee;

      await db.transaction(async (tx) => {
        const [lockedUser] = await tx.select().from(users).where(eq(users.id, req.user!.id)).for('update');
        if (!lockedUser) throw new Error('User not found');

        const activeHoldRows = await tx.select().from(walletHolds)
          .where(and(eq(walletHolds.userId, req.user!.id), eq(walletHolds.status, 'ACTIVE')));
        const totalHeld = activeHoldRows.reduce((sum: number, h: any) => sum + parseFloat(h.amount || '0'), 0);

        const walletBalance = parseFloat(lockedUser.walletBalance || '0');
        const availableBalance = walletBalance - totalHeld;
        if (availableBalance < orderTotal) {
          throw new Error(`INSUFFICIENT_BALANCE:${availableBalance}:${orderTotal}`);
        }

        const newBalance = walletBalance - orderTotal;
        await tx.update(users)
          .set({ walletBalance: newBalance.toFixed(2) })
          .where(eq(users.id, req.user!.id));

        await tx.insert(walletTransactions).values({
          userId: req.user!.id,
          type: 'DEBIT',
          amount: orderTotal.toFixed(2),
          description: `Order payment #${order.orderNumber}`,
          balanceBefore: walletBalance.toFixed(2),
          balanceAfter: newBalance.toFixed(2),
          orderId: order.id,
          createdAt: new Date()
        });

        await tx.update(newOrders)
          .set({ status: 'CONFIRMED', paymentStatus: 'PAID' })
          .where(eq(newOrders.id, order.id));

        await tx.insert(payments).values({
          orderId: order.id,
          amount: order.totalAmount,
          platformFee: platformFee.toFixed(2),
          merchantAmount: merchantAmount.toFixed(2),
          paymentMethod: 'wallet',
          transactionId: `wallet_${order.id}_${Date.now()}`,
          status: 'PAID'
        });
      });

      logger.info(`Order ${order.id} paid via wallet by user ${req.user!.id}`);

      sendPaymentConfirmationNotification(
        order.userId,
        order.orderNumber || `ORD-${order.id}`,
        String(order.totalAmount || '0')
      ).catch((err: unknown) => logger.error('Failed to send wallet payment confirmation push:', err));

      return res.json({
        success: true,
        order: await storage.getOrder(order.id)
      });
    } catch (error: any) {
      if (error?.message?.startsWith('INSUFFICIENT_BALANCE:')) {
        const parts = error.message.split(':');
        const balance = parts[1];
        const needed = parts[2];
        return res.status(400).json({
          error: `Insufficient wallet balance. You need $${parseFloat(needed).toFixed(2)} but have $${parseFloat(balance).toFixed(2)} available. Please top up your wallet.`
        });
      }
      logRouteError('Error confirming order payment', error, req);
      return res.status(500).json({ error: 'Failed to process payment' });
    } finally {
      releasePaymentLock(lockKey);
    }
  });

  // Join group order
  app.post('/api/orders/join-group', authMiddleware, async (req, res) => {
    try {
      const { groupOrderToken, items } = req.body;

      if (!groupOrderToken || !items || !Array.isArray(items)) {
        return res.status(400).json({ error: 'Group order token and items are required' });
      }

      // Find the main group order
      const mainOrder = await storage.getOrderByGroupToken(groupOrderToken);
      if (!mainOrder) {
        return res.status(404).json({ error: 'Group order not found' });
      }

      // Check if group order is still accepting members
      const currentMembers = await storage.getGroupOrderMembers(mainOrder.id);
      if (currentMembers.length >= mainOrder.maxGroupSize) {
        return res.status(400).json({ error: 'Group order is full' });
      }

      // Calculate subtotal for this user's items
      let subtotal = 0;
      for (const item of items) {
        const menuItem = await storage.getMenuItem(item.id);
        if (!menuItem) {
          return res.status(400).json({ error: `Menu item ${item.id} not found` });
        }
        subtotal += parseFloat(menuItem.price.replace('$', '')) * item.quantity;
      }

      const groupBusiness = await storage.getBusiness(mainOrder.businessId);
      const groupTaxRateEnabled = groupBusiness?.taxRateEnabled === true;
      const groupTaxRate = groupTaxRateEnabled && groupBusiness?.taxRate ? parseFloat(groupBusiness.taxRate) : 0;
      const taxAmount = subtotal * groupTaxRate;
      const groupServiceFee = calculateConsumerServiceFee(subtotal);
      const userTotal = subtotal + taxAmount + groupServiceFee;

      // Create individual order for this user
      const orderNumber = `GRP-${mainOrder.orderNumber}-${currentMembers.length + 1}`;
      
      const orderData = {
        userId: req.user!.id,
        businessId: mainOrder.businessId,
        orderNumber,
        serviceType: mainOrder.serviceType,
        subtotal: subtotal.toFixed(2),
        taxAmount: taxAmount.toFixed(2),
        deliveryFee: '0.00',
        transactionFee: groupServiceFee.toFixed(2),
        totalAmount: userTotal.toFixed(2),
        isGroupOrder: true,
        groupOrderToken,
        status: 'PENDING',
        paymentStatus: 'PENDING'
      };

      const order = await storage.createOrder(orderData);
      
      // Create order items
      for (const item of items) {
        await storage.createOrderItem({
          orderId: order.id,
          menuItemId: item.id,
          quantity: item.quantity,
          price: item.price,
          specialInstructions: item.specialInstructions || item.notes || undefined
        });
      }

      return res.json({ order });
    } catch (error) {
      logRouteError('Error joining group order', error, req);
      return res.status(500).json({ error: 'Failed to join group order' });
    }
  });

  // Get group order details
  app.get('/api/orders/group/:token', async (req, res) => {
    try {
      const { token } = req.params as Record<string, string>;
      
      const mainOrder = await storage.getOrderByGroupToken(token);
      if (!mainOrder) {
        return res.status(404).json({ error: 'Group order not found' });
      }

      const members = await storage.getGroupOrderMembers(mainOrder.id);
      const business = await storage.getBusiness(mainOrder.businessId);

      return res.json({
        mainOrder,
        members,
        business,
        spotsRemaining: mainOrder.maxGroupSize - members.length
      });
    } catch (error) {
      logRouteError('Error fetching group order', error, req);
      return res.status(500).json({ error: 'Failed to fetch group order details' });
    }
  });

  // Get user's orders
  app.get('/api/orders', authMiddleware, async (req, res) => {
    try {
      const orders = await storage.getUserOrders(req.user!.id);
      return res.json(orders);
    } catch (error) {
      logRouteError('Error fetching user orders', error, req);
      return res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  // Alias for /api/orders - used by profile page
  app.get('/api/orders/my', authMiddleware, async (req, res) => {
    try {
      const orders = await storage.getUserOrders(req.user!.id);
      return res.json(orders);
    } catch (error) {
      logRouteError('Error fetching user orders', error, req);
      return res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  app.get('/api/orders/:orderId', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId as string);
      if (isNaN(orderId)) return res.status(400).json({ error: 'Invalid order ID' });

      const order = await storage.getOrder(orderId);
      if (!order) return res.status(404).json({ error: 'Order not found' });

      if (order.userId !== req.user!.id) {
        const business = await storage.getBusinessByOwner(req.user!.id);
        if (!business || business.id !== order.businessId) {
          return res.status(403).json({ error: 'Access denied' });
        }
      }

      let deliveryInfo = null;
      const delivery = await storage.getOrderDelivery(orderId);
      if (delivery) {
        let driverName = null;
        if (delivery.driverUserId) {
          const driverUser = await storage.getUser(delivery.driverUserId);
          driverName = driverUser?.fullName || driverUser?.username || null;
        }
        deliveryInfo = {
          deliveryStatus: delivery.deliveryStatus,
          driverName,
          estimatedDeliveryTime: delivery.estimatedDeliveryTime
        };
      }

      return res.json({ ...order, deliveryInfo });
    } catch (error) {
      logRouteError('Error fetching order', error, req);
      return res.status(500).json({ error: 'Failed to fetch order' });
    }
  });

  // Receipt data for a specific order (consumer + ADMIN/SUPERADMIN only)
  app.get('/api/orders/:orderId/receipt', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId as string);
      if (isNaN(orderId)) return res.status(400).json({ error: 'Invalid order ID' });

      const order = await storage.getOrder(orderId);
      if (!order) return res.status(404).json({ error: 'Order not found' });

      const isOwner = order.userId === req.user!.id;
      const isSuperAdmin = req.user?.role === 'SUPERADMIN';
      if (!isOwner && !isSuperAdmin) return res.status(403).json({ error: 'Access denied' });

      const business = await storage.getBusiness(order.businessId);

      const items = (order.items as unknown[] || []).map((item: any) => ({
        name: item.name || 'Item',
        quantity: item.quantity || 1,
        price: parseFloat(item.price || '0'),
        subtotal: parseFloat(item.price || '0') * (item.quantity || 1),
        notes: item.notes || null,
        modifiers: item.modifiers || [],
      }));

      const subtotal    = parseFloat(order.subtotal || '0');
      const taxAmount   = parseFloat(order.taxAmount || '0');
      const deliveryFee = parseFloat(order.deliveryFee || '0');
      const transactionFee = parseFloat(order.transactionFee || '0');
      const tipAmount   = parseFloat(order.tipAmount || '0');
      const totalAmount = parseFloat(order.totalAmount || '0');
      const refundAmount = parseFloat(order.refundAmount || '0');

      // Derive discount: any positive gap between item subtotal + fees and the charged total
      const expectedTotal = subtotal + taxAmount + deliveryFee + transactionFee + tipAmount;
      const discountAmount = Math.max(0, parseFloat((expectedTotal - totalAmount).toFixed(2)));
      const promoCode: string | null = null; // promoCode not in newOrders schema

      return res.json({
        orderId: order.id,
        orderNumber: order.orderNumber || `#${orderId}`,
        status: order.status,
        serviceType: order.serviceType,
        paymentMethod: order.paymentMethod || 'inwallet',
        paymentStatus: order.paymentStatus,
        createdAt: order.createdAt,
        specialInstructions: order.specialInstructions || null,
        deliveryAddress: order.deliveryAddress || null,
        business: {
          id: business?.id,
          name: business?.name || 'Business',
          logoUrl: business?.logoUrl || null,
          address: business?.address || null,
          phone: business?.phone || null,
        },
        items,
        subtotal,
        taxAmount,
        taxSnapshot: order.taxSnapshot || null,
        deliveryFee,
        transactionFee,
        tipAmount,
        discountAmount,
        promoCode,
        totalAmount,
        refundAmount,
      });
    } catch (error) {
      logRouteError('Error fetching order receipt', error, req);
      return res.status(500).json({ error: 'Failed to fetch receipt' });
    }
  });

  // Get messages for a specific order (customer view)
  app.get('/api/orders/:orderId/messages', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId as string);
      if (isNaN(orderId)) return res.status(400).json({ error: 'Invalid order ID' });
      const order = await storage.getOrder(orderId);
      
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      
      // Verify the user owns this order
      if (order.userId !== req.user!.id) {
        return res.status(403).json({ error: 'Access denied' });
      }
      
      const messages = await storage.getMessagesByOrder(orderId);
      return res.json(messages);
    } catch (error) {
      logRouteError('Error fetching order messages', error, req);
      return res.status(500).json({ error: 'Failed to fetch order messages' });
    }
  });

  // Get all unread order messages for the user (notifications)
  app.get('/api/orders/notifications/unread', authMiddleware, async (req, res) => {
    try {
      const messages = await storage.getMessagesByRecipient(req.user!.id);
      // Filter for unread order-related messages
      const unreadOrderMessages = messages.filter(m => m.orderId && !m.isRead);
      return res.json(unreadOrderMessages);
    } catch (error) {
      logRouteError('Error fetching unread order notifications', error, req);
      return res.status(500).json({ error: 'Failed to fetch notifications' });
    }
  });

  // Mark order message as read
  app.patch('/api/orders/messages/:messageId/read', authMiddleware, async (req, res) => {
    try {
      const messageId = parseInt(req.params.messageId as string);
      if (isNaN(messageId)) return res.status(400).json({ error: 'Invalid message ID' });
      
      // Get the message to verify ownership
      const messages = await storage.getMessagesByRecipient(req.user!.id);
      const message = messages.find(m => m.id === messageId);
      
      if (!message) {
        return res.status(404).json({ error: 'Message not found or not authorized' });
      }
      
      await storage.markMessageAsRead(messageId);
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error marking message as read', error, req);
      return res.status(500).json({ error: 'Failed to mark message as read' });
    }
  });

  // Get business orders (orders received by the business)
  app.get('/api/business/orders/:businessId', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ error: 'Invalid business ID' });
      
      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        if (req.user!.role !== 'SUPERADMIN' && req.user!.role !== 'ADMIN') {
          return res.status(403).json({ error: 'Access denied' });
        }
      }
      
      // Get all orders for this business
      const orders = await storage.getOrdersByBusinessId(businessId);
      return res.json(orders);
    } catch (error) {
      logRouteError('Error fetching business orders', error, req);
      return res.status(500).json({ error: 'Failed to fetch business orders' });
    }
  });

  app.get('/api/business/export/csv/:businessId', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ error: 'Invalid business ID' });

      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        if (req.user!.role !== 'SUPERADMIN') {
          return res.status(403).json({ error: 'Access denied' });
        }
      }

      const { from, to, type } = req.query;
      const fromDate = from ? new Date(from as string) : new Date(0);
      fromDate.setHours(0, 0, 0, 0);
      const toDate = to ? new Date(to as string) : new Date();
      toDate.setHours(23, 59, 59, 999);
      const validTypes = ['sales_summary', 'transaction_detail', 'tax_report'];
      const reportType = (type as string) || 'sales_summary';
      if (!validTypes.includes(reportType)) {
        return res.status(400).json({ error: `Invalid report type. Must be one of: ${validTypes.join(', ')}` });
      }

      const business = await storage.getBusiness(businessId);
      const businessName = business?.name || 'Business';
      const allOrders = await storage.getOrdersByBusinessId(businessId);
      const filteredOrders = allOrders.filter((o: any) => {
        const d = new Date(o.createdAt || 0);
        return d >= fromDate && d <= toDate;
      });

      const escCSV = (v: any) => {
        const s = String(v ?? '');
        return (s.includes(',') || s.includes('"') || s.includes('\n')) ? `"${s.replace(/"/g, '""')}"` : s;
      };

      const reportLabel = reportType === 'sales_summary' ? 'Sales Summary' : reportType === 'transaction_detail' ? 'Transaction Detail' : 'Tax Report';
      const filename = `${reportType}-${businessName.replace(/\s+/g, '-').toLowerCase()}-${(from || 'all') as string}.csv`;

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      const writeRow = (cells: string[]) => res.write(cells.join(',') + '\n');

      writeRow([escCSV(`${businessName} — ${reportLabel}`)]);
      writeRow([escCSV(`Generated: ${new Date().toLocaleDateString()}`)]);
      writeRow([escCSV(`Period: ${fromDate.toLocaleDateString()} — ${toDate.toLocaleDateString()}`)]);
      writeRow([escCSV(`Total rows: ${filteredOrders.length}`)]);
      res.write('\n');

      // Compute totals in one pass
      let grossTotal = 0, taxTotal = 0, feesTotal = 0, netTotal = 0;
      filteredOrders.forEach((o: any) => {
        const gross = parseFloat(o.subtotal || o.totalAmount || 0);
        const tax = parseFloat(o.taxAmount || 0);
        const pct = getPlatformFeePercent(gross);
        const fee = parseFloat((gross * pct / 100).toFixed(2));
        grossTotal += gross;
        taxTotal += tax;
        feesTotal += fee;
        netTotal += (gross - fee);
      });

      if (reportType === 'sales_summary' || reportType === 'tax_report') {
        writeRow([escCSV('FINANCIAL SUMMARY')]);
        writeRow([escCSV('Metric'), escCSV('Amount (USD)')]);
        writeRow([escCSV('Total Revenue (Gross Sales)'), escCSV(grossTotal.toFixed(2))]);
        writeRow([escCSV('Tax (if applicable)'), escCSV(taxTotal.toFixed(2))]);
        writeRow([escCSV('Platform Fees'), escCSV(feesTotal.toFixed(2))]);
        writeRow([escCSV('Net Earnings'), escCSV(netTotal.toFixed(2))]);
        writeRow([escCSV('Total Orders'), escCSV(filteredOrders.length)]);
        res.write('\n');
      }

      if (reportType === 'transaction_detail' || reportType === 'tax_report') {
        writeRow([escCSV('TRANSACTION DETAIL')]);
        writeRow([
          escCSV('Date'), escCSV('Order #'), escCSV('Gross Sales'),
          escCSV('Tax Amount'), escCSV('Platform Fee'), escCSV('Net Earnings'),
          escCSV('Payment Method'), escCSV('Service Type'), escCSV('Items'), escCSV('Customer')
        ]);
        let custCounter = 1;
        const custMap = new Map<number, string>();
        filteredOrders
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .forEach((o: any) => {
            const gross = parseFloat(o.subtotal || o.totalAmount || 0);
            const tax = parseFloat(o.taxAmount || 0);
            const pct = getPlatformFeePercent(gross);
            const fee = parseFloat((gross * pct / 100).toFixed(2));
            const custId = o.userId || o.customerId;
            let label = 'Guest';
            if (custId) {
              if (!custMap.has(custId)) custMap.set(custId, `Customer ${String.fromCharCode(64 + custCounter++)}`);
              label = custMap.get(custId)!;
            }
            const items = o.items?.map((i: any) => i.name).join('; ') || '';
            writeRow([
              escCSV(new Date(o.createdAt).toLocaleDateString()),
              escCSV(o.orderNumber || `#${o.id}`),
              escCSV(gross.toFixed(2)), escCSV(tax.toFixed(2)),
              escCSV(fee.toFixed(2)), escCSV((gross - fee).toFixed(2)),
              escCSV(o.paymentMethod || 'wallet'),
              escCSV(o.serviceType || 'order'),
              escCSV(items),
              escCSV(label),
            ]);
          });
      }

      return res.end();
    } catch (error: any) {
      logRouteError('Error generating business CSV export', error, req);
      return res.status(500).json({ error: 'Failed to generate CSV' });
    }
  });

  app.get('/api/business/export/pdf/:businessId', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ error: 'Invalid business ID' });

      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        if (req.user!.role !== 'SUPERADMIN') {
          return res.status(403).json({ error: 'Access denied' });
        }
      }

      const { from, to, type } = req.query;
      const fromDate = from ? new Date(from as string) : new Date(0);
      fromDate.setHours(0, 0, 0, 0);
      const toDate = to ? new Date(to as string) : new Date();
      toDate.setHours(23, 59, 59, 999);
      const validPdfTypes = ['sales_summary', 'transaction_detail', 'tax_report'];
      const reportType = (type as string) || 'sales_summary';
      if (!validPdfTypes.includes(reportType)) {
        return res.status(400).json({ error: `Invalid report type. Must be one of: ${validPdfTypes.join(', ')}` });
      }
      const reportLabel = reportType === 'sales_summary' ? 'Sales Summary' : reportType === 'transaction_detail' ? 'Transaction Detail' : 'Tax Report';

      const business = await storage.getBusiness(businessId);
      const businessName = business?.name || 'Business';
      const allOrders = await storage.getOrdersByBusinessId(businessId);
      const filteredOrders = allOrders.filter((o: any) => {
        const d = new Date(o.createdAt || 0);
        return d >= fromDate && d <= toDate;
      });

      const PDFDocument = (await import('pdfkit')).default;
      const doc = new PDFDocument({ size: 'A4', margin: 40 });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));

      const pdfReady = new Promise<Buffer>((resolve) => {
        doc.on('end', () => resolve(Buffer.concat(chunks)));
      });

      doc.fontSize(20).font('Helvetica-Bold').text(businessName, { align: 'center' });
      doc.fontSize(13).font('Helvetica').text(reportLabel, { align: 'center' });
      doc.fontSize(10).text(`Period: ${fromDate.toLocaleDateString()} — ${toDate.toLocaleDateString()}`, { align: 'center' });
      doc.text(`Generated: ${new Date().toLocaleDateString()}`, { align: 'center' });
      doc.moveDown();
      doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke();
      doc.moveDown();

      let grossTotal = 0, taxTotal = 0, feesTotal = 0, netTotal = 0;
      filteredOrders.forEach((o: any) => {
        const gross = parseFloat(o.subtotal || o.totalAmount || 0);
        const tax = parseFloat(o.taxAmount || 0);
        const pct = getPlatformFeePercent(gross);
        const fee = parseFloat((gross * pct / 100).toFixed(2));
        grossTotal += gross;
        taxTotal += tax;
        feesTotal += fee;
        netTotal += (gross - fee);
      });

      if (reportType === 'sales_summary' || reportType === 'tax_report') {
        doc.fontSize(14).font('Helvetica-Bold').text('Financial Summary');
        doc.moveDown(0.5);
        doc.fontSize(10).font('Helvetica');
        const summaryRows = [
          ['Total Revenue (Gross Sales)', `$${grossTotal.toFixed(2)}`],
          ['Tax (if applicable)', `$${taxTotal.toFixed(2)}`],
          ['Platform Fees', `$${feesTotal.toFixed(2)}`],
          ['Net Earnings', `$${netTotal.toFixed(2)}`],
          ['Total Orders', String(filteredOrders.length)],
        ];
        summaryRows.forEach(([label, value]) => {
          doc.text(`${label}: ${value}`);
        });
        doc.moveDown();
      }

      if (reportType === 'transaction_detail' || reportType === 'tax_report') {
        doc.fontSize(14).font('Helvetica-Bold').text('Transaction Detail');
        doc.moveDown(0.5);
        doc.fontSize(8).font('Helvetica-Bold');

        const colX = [40, 100, 160, 205, 250, 295, 345, 395, 455];
        const headers = ['Date', 'Order #', 'Gross', 'Tax', 'Fee', 'Net', 'Method', 'Items', 'Customer'];
        headers.forEach((h, i) => doc.text(h, colX[i], doc.y, { continued: i < headers.length - 1, width: (colX[i + 1] || 555) - colX[i] }));
        doc.moveDown(0.3);
        doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke();
        doc.moveDown(0.3);

        doc.fontSize(7).font('Helvetica');
        let custCounter = 1;
        const custMap = new Map<number, string>();

        filteredOrders
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .forEach((o: any) => {
            if (doc.y > 750) doc.addPage();
            const gross = parseFloat(o.subtotal || o.totalAmount || 0);
            const tax = parseFloat(o.taxAmount || 0);
            const pct = getPlatformFeePercent(gross);
            const fee = parseFloat((gross * pct / 100).toFixed(2));
            const custId = o.userId || o.customerId;
            let label = 'Guest';
            if (custId) {
              if (!custMap.has(custId)) custMap.set(custId, `Cust ${String.fromCharCode(64 + custCounter++)}`);
              label = custMap.get(custId)!;
            }
            const items = (o.items?.map((i: any) => i.name).join('; ') || '').substring(0, 20);
            const rowY = doc.y;
            const vals = [
              new Date(o.createdAt).toLocaleDateString(),
              String(o.orderNumber || `#${o.id}`).substring(0, 12),
              `$${gross.toFixed(2)}`,
              `$${tax.toFixed(2)}`,
              `$${fee.toFixed(2)}`,
              `$${(gross - fee).toFixed(2)}`,
              String(o.paymentMethod || 'wallet').substring(0, 8),
              items,
              label,
            ];
            vals.forEach((v, i) => {
              doc.text(v, colX[i], rowY, { width: (colX[i + 1] || 555) - colX[i] });
            });
            doc.moveDown(0.2);
          });
      }

      if (reportType === 'tax_report') {
        doc.moveDown();
        doc.fontSize(8).font('Helvetica-Oblique');
        doc.text('NOTE: If tax was collected on orders, businesses are responsible for remitting that amount to the relevant tax authority per local regulations.', 40, doc.y, { width: 515 });
      }

      doc.end();
      const pdfBuffer = await pdfReady;

      const filename = `${reportType}-${businessName.replace(/\s+/g, '-').toLowerCase()}-${(from || 'all') as string}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(pdfBuffer);
    } catch (error: any) {
      logRouteError('Error generating business PDF export', error, req);
      return res.status(500).json({ error: 'Failed to generate PDF' });
    }
  });

  // Send message to customer regarding their order (with ownership verification)
  app.post('/api/business/orders/message', authMiddleware, async (req, res) => {
    try {
      const { orderId, businessId, recipientId, content } = req.body;
      
      if (!orderId || !businessId || !recipientId || !content) {
        return res.status(400).json({ error: 'Missing required fields: orderId, businessId, recipientId, content' });
      }
      
      // Verify user owns this business
      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        return res.status(403).json({ error: 'Access denied: You do not own this business' });
      }
      
      // Verify the order belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order || order.businessId !== businessId) {
        return res.status(403).json({ error: 'Access denied: Order does not belong to this business' });
      }
      
      // Verify the recipient is the customer on this order
      if (order.userId !== recipientId) {
        return res.status(403).json({ error: 'Access denied: Recipient is not the customer on this order' });
      }
      
      // Create the message with order context
      const message = await storage.createMessage({
        senderId: req.user!.id,
        recipientId: recipientId,
        content: `[Order #${orderId}] ${content}`,
        messageType: 'TEXT',
      });
      
      return res.json({ success: true, message });
    } catch (error) {
      logRouteError('Error sending order message', error, req);
      return res.status(500).json({ error: 'Failed to send message' });
    }
  });
}
