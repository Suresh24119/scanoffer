import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { UpgradeSubscriptionModal } from '@/features/plans/components/UpgradeSubscriptionModal';
import { useCreateQr } from '@/features/qr/hooks/useQr';
import {
  addMenuItem,
  createMenu,
  createMenuCategory,
  deleteMenuCategory,
  deleteMenuItem,
  getMenuDetails,
  getMenus,
  linkMenuQr,
  toggleMenuItemAvailability,
  updateMenuItem,
} from '@/features/menus/services/menusApi';
import type { DigitalMenu, MenuCategory, MenuItemRecord } from '@/types/menus';
import type { SubscriptionEligibility } from '@/types/subscription';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { MediaUploader } from '@/shared/components/media-uploader';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

export default function DigitalMenuBuilderScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ qrId?: string }>();
  const existingQrId = params.qrId || '';

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [menu, setMenu] = useState<DigitalMenu | null>(null);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItemRecord[]>([]);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'non_veg'>('all');
  const [search, setSearch] = useState('');

  // Modals
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItemRecord | null>(null);
  const [showCatModal, setShowCatModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [limitData, setLimitData] = useState<SubscriptionEligibility | null>(null);

  // Item form
  const [itemName, setItemName] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemCatId, setItemCatId] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemSalePrice, setItemSalePrice] = useState('');
  const [itemFoodType, setItemFoodType] = useState<'veg' | 'non_veg' | 'vegan' | 'egg'>('veg');
  const [itemImageUrl, setItemImageUrl] = useState('');
  const [itemBestseller, setItemBestseller] = useState(false);
  const [savingItem, setSavingItem] = useState(false);
  const [creatingQr, setCreatingQr] = useState(false);
  const [pendingQrId, setPendingQrId] = useState('');

  const createQrMutation = useCreateQr();

  const loadOrInitMenu = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const listRes = await getMenus();
      const menus = listRes.data || [];
      let activeMenu: DigitalMenu | undefined;
      if (existingQrId) {
        activeMenu = menus.find((candidate) => candidate.qrCodeId === existingQrId);
        if (!activeMenu) {
          activeMenu = menus.find((candidate) => !candidate.qrCodeId);
          if (activeMenu) {
            await linkMenuQr(activeMenu.id, existingQrId);
            activeMenu = { ...activeMenu, qrCodeId: existingQrId };
          } else {
            const created = await createMenu({
              name: 'The Food Corner Menu',
              description: 'Fresh Food. Digital Experience.',
              qrCodeId: existingQrId,
            });
            activeMenu = created.data;
          }
        }
      } else {
        activeMenu = menus.find((candidate) => !candidate.qrCodeId);
      }
      if (!activeMenu) {
        const created = await createMenu({
          name: 'The Food Corner Menu',
          description: 'Fresh Food. Digital Experience.',
        });
        activeMenu = created.data;
      }

      const details = await getMenuDetails(activeMenu.id);
      if (!details.menu) throw new Error('The menu response was incomplete. Please retry.');
      setMenu(details.menu);
      setCategories(details.categories || []);
      setItems(details.items || []);
      setItemCatId((current) => current || details.categories?.[0]?.id || '');
    } catch (err: any) {
      setLoadError(extractErrorMessage(err, 'Could not load the menu. Please retry.'));
    } finally {
      setLoading(false);
    }
  }, [existingQrId]);

  useEffect(() => {
    void loadOrInitMenu();
  }, [loadOrInitMenu]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const catMatch = selectedCategory === 'all' || item.categoryId === selectedCategory;
      const dietMatch = dietFilter === 'all' ||
        (dietFilter === 'veg' ? item.foodType === 'veg' || item.foodType === 'vegan' : item.foodType === dietFilter);
      const q = search.trim().toLowerCase();
      const searchMatch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q);
      return catMatch && dietMatch && searchMatch;
    });
  }, [items, selectedCategory, dietFilter, search]);

  const availableCount = items.filter((i) => i.isAvailable).length;

  const openAddItem = () => {
    setEditingItem(null);
    setItemName('');
    setItemDesc('');
    setItemPrice('');
    setItemSalePrice('');
    setItemFoodType('veg');
    setItemImageUrl('');
    setItemBestseller(false);
    if (categories.length > 0) setItemCatId(categories[0].id);
    setShowItemModal(true);
  };

  const openEditItem = (item: MenuItemRecord) => {
    setEditingItem(item);
    setItemName(item.name);
    setItemDesc(item.description || '');
    setItemPrice(String(item.price));
    setItemSalePrice(item.salePrice !== null ? String(item.salePrice) : '');
    setItemFoodType(item.foodType);
    setItemImageUrl(item.imageUrl || '');
    setItemBestseller(item.isBestseller);
    setItemCatId(item.categoryId);
    setShowItemModal(true);
  };

  const handleSaveItem = async () => {
    if (!menu) return;
    if (!itemName.trim() || !itemPrice.trim() || !itemCatId) {
      Toast.show({ type: 'error', text1: 'Name, Category & Price Required' });
      return;
    }

    const priceNum = Number(itemPrice);
    const saleNum = itemSalePrice.trim() ? Number(itemSalePrice) : null;
    if (!Number.isFinite(priceNum) || priceNum < 0 || priceNum > 1_000_000_000) {
      Toast.show({ type: 'error', text1: 'Invalid Regular Price', text2: 'Enter a valid price from 0 to 1,000,000,000.' });
      return;
    }
    if (saleNum !== null && (!Number.isFinite(saleNum) || saleNum < 0 || saleNum > priceNum)) {
      Toast.show({ type: 'error', text1: 'Invalid Sale Price', text2: 'Sale price must be between 0 and the regular price.' });
      return;
    }

    setSavingItem(true);
    try {
      if (editingItem) {
        await updateMenuItem(editingItem.id, {
          categoryId: itemCatId,
          name: itemName.trim(),
          description: itemDesc.trim(),
          price: priceNum,
          salePrice: saleNum,
          foodType: itemFoodType,
          imageUrl: itemImageUrl.trim(),
          isBestseller: itemBestseller,
        });
        Toast.show({ type: 'success', text1: 'Dish Updated' });
      } else {
        await addMenuItem(menu.id, {
          categoryId: itemCatId,
          name: itemName.trim(),
          description: itemDesc.trim(),
          price: priceNum,
          salePrice: saleNum,
          foodType: itemFoodType,
          imageUrl: itemImageUrl.trim(),
          isAvailable: true,
          isBestseller: itemBestseller,
        });
        Toast.show({ type: 'success', text1: 'Dish Added to Menu' });
      }
      setShowItemModal(false);
      await loadOrInitMenu();
    } catch (err: any) {
      if (err?.response?.status === 403) {
        const apiErr = err?.response?.data;
        setLimitData(apiErr?.data || { message: apiErr?.error });
        setShowItemModal(false);
        setShowUpgradeModal(true);
        return;
      }
      Toast.show({ type: 'error', text1: 'Save Failed', text2: extractErrorMessage(err, 'Try again.') });
    } finally {
      setSavingItem(false);
    }
  };

  const handleToggleAvailability = async (item: MenuItemRecord, nextVal: boolean) => {
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, isAvailable: nextVal } : i)));
    try {
      await toggleMenuItemAvailability(item.id, nextVal);
    } catch {
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, isAvailable: !nextVal } : i)));
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    try {
      await deleteMenuItem(itemId);
      setItems((prev) => prev.filter((i) => i.id !== itemId));
      Toast.show({ type: 'success', text1: 'Item Removed' });
    } catch {
      Toast.show({ type: 'error', text1: 'Could not remove item' });
    }
  };

  const handleAddCategory = async () => {
    if (!menu || !newCategoryName.trim()) return;
    try {
      const res = await createMenuCategory(menu.id, newCategoryName.trim());
      setCategories((prev) => [...prev, res.data]);
      setNewCategoryName('');
      Toast.show({ type: 'success', text1: 'Category Added' });
    } catch (err: any) {
      if (err?.response?.status === 403) {
        const apiErr = err?.response?.data;
        setLimitData(apiErr?.data || { message: apiErr?.error });
        setShowCatModal(false);
        setShowUpgradeModal(true);
        return;
      }
      Toast.show({ type: 'error', text1: 'Error', text2: extractErrorMessage(err, 'Could not add category.') });
    }
  };

  const handleDeleteCategory = async (category: MenuCategory) => {
    try {
      await deleteMenuCategory(category.id);
      const nextCategoryId = categories.find((candidate) => candidate.id !== category.id)?.id || '';
      setCategories((prev) => prev.filter((candidate) => candidate.id !== category.id));
      setItems((prev) => prev.filter((item) => item.categoryId !== category.id));
      setItemCatId((current) => current === category.id ? nextCategoryId : current);
      setSelectedCategory((current) => current === category.id ? 'all' : current);
      Toast.show({ type: 'success', text1: 'Category Removed' });
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Could Not Remove Category',
        text2: extractErrorMessage(err, 'The category may still contain menu items.'),
      });
    }
  };

  const handleGenerateMenuQr = async () => {
    if (!menu) return;
    if (existingQrId) {
      Toast.show({
        type: 'success',
        text1: 'Menu Saved',
        text2: 'Changes to this linked menu are already live.',
      });
      router.back();
      return;
    }

    setCreatingQr(true);
    let qrId = pendingQrId;
    try {
      if (!qrId) {
        const res = await createQrMutation.mutateAsync({
          title: menu.name,
          contentType: 'menu',
          description: `${categories.length} categories â€¢ ${items.length} items â€¢ ${menu.description}`,
          isDynamic: true,
          design: {
            foreground_color: '#111827',
            background_color: '#FFFFFF',
            frame_text: 'Scan To View Menu',
          },
          content: { menu_id: menu.id },
        });

        if (!res.success || !res.qr?.id) throw new Error('The QR was not created. Please retry.');
        qrId = res.qr.id;
        setPendingQrId(qrId);
      }

      await linkMenuQr(menu.id, qrId);
      setPendingQrId('');
      router.replace({ pathname: '/qr-success', params: { id: qrId, title: menu.name } });
    } catch (err: any) {
      const apiErr = err?.response?.data;
      if (err?.response?.status === 403 && apiErr?.code === 'QR_LIMIT_REACHED') {
        setLimitData(apiErr?.data || null);
        setShowUpgradeModal(true);
        return;
      }
      const message = extractErrorMessage(err, 'Try again.');
      Toast.show({
        type: 'error',
        text1: qrId ? 'QR Created, Link Pending' : 'Could Not Create QR',
        text2: qrId ? `${message} Tap â€œFinish QR Setupâ€ to retry linking.` : message,
        visibilityTime: 6000,
      });
    } finally {
      setCreatingQr(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.page, styles.centered]}>
        <ActivityIndicator size="large" color="#111827" />
        <Text style={styles.loadingText}>Loading Digital Menu Builder...</Text>
      </View>
    );
  }

  if (!menu) {
    return (
      <View style={styles.page}>
        <AppHeader title="Digital Menu Builder" showBack />
        <View style={{ padding: 20, gap: 14 }}>
          <Text style={styles.errorText}>{loadError || 'Could not load the digital menu.'}</Text>
          <AppButton label="Retry" onPress={() => { void loadOrInitMenu(); }} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <AppHeader title="Digital Menu Builder" showBack />

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        {loadError ? (
          <Pressable accessibilityRole="button" onPress={() => { void loadOrInitMenu(); }} style={styles.loadErrorCard}>
            <Text style={styles.errorText}>{loadError} Tap to retry.</Text>
          </Pressable>
        ) : null}
        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>{menu?.name || 'The Food Corner'}</Text>
          <Text style={styles.heroSub}>{menu?.description || 'Fresh Food. Digital Experience.'}</Text>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{categories.length}</Text>
              <Text style={styles.statLabel}>Categories</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{items.length}</Text>
              <Text style={styles.statLabel}>Menu Items</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statVal, { color: '#BEF264' }]}>{availableCount}</Text>
              <Text style={styles.statLabel}>Available</Text>
            </View>
          </View>

          <View style={styles.heroActions}>
            <Pressable onPress={openAddItem} style={styles.heroPrimaryBtn}>
              <Text style={styles.heroPrimaryText}>+ Add Item</Text>
            </Pressable>
            <Pressable onPress={() => setShowCatModal(true)} style={styles.heroSecondaryBtn}>
              <Text style={styles.heroSecondaryText}>Categories</Text>
            </Pressable>
            <Pressable onPress={() => setShowPreview(true)} style={styles.heroSecondaryBtn}>
              <Text style={styles.heroSecondaryText}>Preview</Text>
            </Pressable>
          </View>
        </View>

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search food items..."
          placeholderTextColor="#94A3B8"
          style={styles.searchInput}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Pressable
            onPress={() => setSelectedCategory('all')}
            style={[styles.chip, selectedCategory === 'all' && styles.chipActive]}>
            <Text style={[styles.chipText, selectedCategory === 'all' && styles.chipTextActive]}>All</Text>
          </Pressable>
          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setSelectedCategory(cat.id)}
                style={[styles.chip, active && styles.chipActive]}>
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.dietRow}>
          {([
            { id: 'all', label: 'All Items' },
            { id: 'veg', label: 'â— Veg' },
            { id: 'non_veg', label: 'â— Non-Veg' },
          ] as const).map((d) => {
            const active = dietFilter === d.id;
            return (
              <Pressable
                key={d.id}
                onPress={() => setDietFilter(d.id)}
                style={[styles.dietChip, active && styles.dietChipActive]}>
                <Text style={[styles.dietText, active && styles.dietTextActive]}>{d.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {filteredItems.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>{items.length === 0 ? 'No dishes yet' : 'No matching dishes'}</Text>
            <Text style={styles.emptySub}>{items.length === 0 ? 'Tap "+ Add Item" above to build your digital menu.' : 'Change the category, diet filter, or search text.'}</Text>
          </View>
        ) : (
          filteredItems.map((item) => {
            const isVeg = item.foodType === 'veg' || item.foodType === 'vegan';
            const displayPrice = item.salePrice !== null ? item.salePrice : item.price;
            return (
              <View key={item.id} style={styles.itemCard}>
                <View style={styles.itemTop}>
                  {item.imageUrl ? (
                    <Image source={{ uri: item.imageUrl }} style={styles.foodThumb} />
                  ) : (
                    <View style={styles.foodPlaceholder}>
                      <Text style={{ fontSize: 20 }}>ðŸ½ï¸</Text>
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={styles.rowBetween}>
                      <View style={styles.dietTagRow}>
                        <View style={[styles.dietDot, { backgroundColor: isVeg ? '#10B981' : '#EF4444' }]} />
                        <Text style={styles.dietLabel}>{isVeg ? 'Veg' : 'Non-Veg'}</Text>
                        {item.isBestseller ? <Text style={styles.bestTag}>Bestseller</Text> : null}
                      </View>
                      <Text style={styles.catLabel}>{item.categoryName || 'Menu'}</Text>
                    </View>

                    <Text style={styles.itemTitle}>{item.name}</Text>
                    <View style={styles.priceRow}>
                      <Text style={styles.salePrice}>â‚¹{displayPrice}</Text>
                      {item.salePrice !== null && item.salePrice < item.price ? (
                        <Text style={styles.strikePrice}>â‚¹{item.price}</Text>
                      ) : null}
                    </View>
                  </View>
                </View>

                <View style={styles.itemBottom}>
                  <View style={styles.availRow}>
                    <Switch
                      value={item.isAvailable}
                      onValueChange={(v) => { void handleToggleAvailability(item, v); }}
                      trackColor={{ true: '#10B981' }}
                    />
                    <Text style={[styles.availText, !item.isAvailable && { color: '#DC2626' }]}>
                      {item.isAvailable ? 'Available' : 'Sold Out'}
                    </Text>
                  </View>

                  <View style={styles.itemBtns}>
                    <Pressable onPress={() => openEditItem(item)} style={styles.editBtn}>
                      <Text style={styles.editBtnText}>Edit</Text>
                    </Pressable>
                    <Pressable onPress={() => { void handleDeleteItem(item.id); }} style={styles.delBtn}>
                      <Text style={styles.delBtnText}>Delete</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          })
        )}

        <View style={styles.permanentNote}>
          <Text style={styles.noteTitle}>Permanent Restaurant QR</Text>
          <Text style={styles.noteSub}>Menu & price updates never change your printed QR code.</Text>
        </View>

        <AppButton
          disabled={creatingQr}
          label={creatingQr ? 'Setting up QR...' : existingQrId ? 'Save & Return to QR' : pendingQrId ? 'Finish QR Setup' : 'Generate Permanent Menu QR'}
          trailing="â†’"
          onPress={() => { void handleGenerateMenuQr(); }}
        />
      </ScrollView>

      {/* Add / Edit Food Item Modal */}
      <Modal visible={showItemModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalScroll}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{editingItem ? 'Edit Food Item' : 'Add Food Item'}</Text>

              <Text style={styles.label}>Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {categories.map((c) => {
                  const active = itemCatId === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setItemCatId(c.id)}
                      style={[styles.chip, active && styles.chipActive]}>
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{c.name}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={styles.label}>Dish Name *</Text>
              <TextInput
                value={itemName}
                onChangeText={setItemName}
                placeholder="e.g. Margherita Pizza"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />

              <Text style={styles.label}>Description</Text>
              <TextInput
                value={itemDesc}
                onChangeText={setItemDesc}
                placeholder="Classic mozzarella cheese pizza"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />

              <View style={styles.twoCol}>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={styles.label}>Regular Price (â‚¹) *</Text>
                  <TextInput
                    keyboardType="numeric"
                    value={itemPrice}
                    onChangeText={setItemPrice}
                    placeholder="249"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                  />
                </View>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={styles.label}>Discount Price (â‚¹)</Text>
                  <TextInput
                    keyboardType="numeric"
                    value={itemSalePrice}
                    onChangeText={setItemSalePrice}
                    placeholder="199"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                  />
                </View>
              </View>

              <Text style={styles.label}>Food Type</Text>
              <View style={styles.dietRow}>
                {([
                  { id: 'veg', label: 'Veg' },
                  { id: 'non_veg', label: 'Non-Veg' },
                  { id: 'egg', label: 'Egg' },
                ] as const).map((ft) => {
                  const active = itemFoodType === ft.id;
                  return (
                    <Pressable
                      key={ft.id}
                      onPress={() => setItemFoodType(ft.id)}
                      style={[styles.dietChip, active && styles.dietChipActive]}>
                      <Text style={[styles.dietText, active && styles.dietTextActive]}>{ft.label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <MediaUploader
                value={itemImageUrl}
                onChange={(url) => setItemImageUrl(url)}
                label="Food Image (Optional)"
                helperText="Upload a dish photo for your digital menu."
              />

              <View style={styles.rowBetween}>
                <Text style={styles.label}>Mark as Bestseller</Text>
                <Switch value={itemBestseller} onValueChange={setItemBestseller} trackColor={{ true: '#10B981' }} />
              </View>

              <View style={styles.heroActions}>
                <Pressable onPress={() => setShowItemModal(false)} style={styles.cancelBtn}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <View style={{ flex: 1 }}>
                  <AppButton
                    disabled={savingItem}
                    label={savingItem ? 'Saving...' : 'Save Dish'}
                    onPress={() => { void handleSaveItem(); }}
                  />
                </View>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Categories Modal */}
      <Modal visible={showCatModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Manage Categories</Text>
            <View style={styles.twoCol}>
              <TextInput
                value={newCategoryName}
                onChangeText={setNewCategoryName}
                placeholder="e.g. Starters"
                placeholderTextColor="#94A3B8"
                style={[styles.input, { flex: 1 }]}
              />
              <Pressable onPress={() => { void handleAddCategory(); }} style={styles.addCatBtn}>
                <Text style={styles.addCatText}>Add</Text>
              </Pressable>
            </View>
            {categories.map((c) => (
              <View key={c.id} style={styles.catRow}>
                <Text style={styles.catRowText}>{c.name}</Text>
                <Pressable accessibilityRole="button" onPress={() => { void handleDeleteCategory(c); }}>
                  <Text style={styles.delBtnText}>Remove</Text>
                </Pressable>
              </View>
            ))}
            <AppButton label="Done" onPress={() => setShowCatModal(false)} />
          </View>
        </View>
      </Modal>

      {/* Customer Menu Preview Modal */}
      <Modal visible={showPreview} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.previewPhone}>
            <View style={styles.previewHeader}>
              <Text style={styles.previewTitle}>{menu?.name || 'The Food Corner'}</Text>
              <Text style={styles.previewSub}>Digital Food Menu Â· Always Updated</Text>
            </View>
            <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: 10 }}>
              {items
                .filter((i) => i.isAvailable)
                .map((i) => (
                  <View key={i.id} style={styles.previewDish}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.previewDishName}>{i.name}</Text>
                      <Text style={styles.previewDishDesc}>{i.description || i.categoryName}</Text>
                    </View>
                    <Text style={styles.previewDishPrice}>
                      â‚¹{i.salePrice !== null ? i.salePrice : i.price}
                    </Text>
                  </View>
                ))}
            </ScrollView>
            <AppButton label="Close Preview" onPress={() => setShowPreview(false)} />
          </View>
        </View>
      </Modal>

      <UpgradeSubscriptionModal
        visible={showUpgradeModal}
        planName={limitData?.plan_name || 'Free'}
        qrUsed={limitData?.qr_used ?? 1}
        qrLimit={limitData?.qr_limit ?? 1}
        message={limitData?.message || 'Upgrade your plan to unlock more menus, categories, items, or QR codes.'}
        onClose={() => setShowUpgradeModal(false)}
        onSubscribe={() => {
          setShowUpgradeModal(false);
          router.push('/plans');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FEE7' },
  centered: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { color: '#475569', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  errorText: { color: '#991B1B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13, lineHeight: 19 },
  loadErrorCard: { backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1, borderRadius: 14, padding: 14 },
  content: { padding: 18, gap: 12 },
  heroCard: { backgroundColor: '#111827', borderRadius: 18, padding: 18, gap: 10 },
  heroTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 20 },
  heroSub: { color: '#94A3B8', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 },
  statsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  statBox: {
    flex: 1,
    backgroundColor: '#1F2937',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statVal: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 18 },
  statLabel: { color: '#94A3B8', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  heroActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  heroPrimaryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: '#BEF264',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroPrimaryText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  heroSecondaryBtn: {
    paddingHorizontal: 14,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: '#374151',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroSecondaryText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  searchInput: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    color: '#111827',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 14,
  },
  chipRow: { gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  chipActive: { backgroundColor: '#111827', borderColor: '#111827' },
  chipText: { color: '#334155', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  chipTextActive: { color: '#BEF264' },
  dietRow: { flexDirection: 'row', gap: 8 },
  dietChip: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dietChipActive: { backgroundColor: '#111827', borderColor: '#111827' },
  dietText: { color: '#334155', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  dietTextActive: { color: '#BEF264' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 },
  emptySub: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, textAlign: 'center' },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 10,
  },
  itemTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  foodThumb: { width: 58, height: 58, borderRadius: 12, backgroundColor: '#F1F5F9' },
  foodPlaceholder: {
    width: 58,
    height: 58,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dietTagRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dietDot: { width: 8, height: 8, borderRadius: 4 },
  dietLabel: { color: '#475569', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 },
  bestTag: {
    backgroundColor: '#FEF3C7',
    color: '#B45309',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  catLabel: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  itemTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  salePrice: { color: '#059669', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  strikePrice: {
    color: '#94A3B8',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
    textDecorationLine: 'line-through',
  },
  itemBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  availRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  availText: { color: '#047857', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  itemBtns: { flexDirection: 'row', gap: 8 },
  editBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#F1F5F9' },
  editBtnText: { color: '#0F172A', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  delBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#FEE2E2' },
  delBtnText: { color: '#DC2626', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  permanentNote: {
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    gap: 2,
  },
  noteTitle: { color: '#065F46', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  noteSub: { color: '#047857', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.65)', justifyContent: 'center', padding: 18 },
  modalScroll: { flexGrow: 1, justifyContent: 'center' },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, gap: 10 },
  modalTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 17 },
  label: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  input: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    color: '#111827',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 14,
  },
  twoCol: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  cancelBtn: {
    paddingHorizontal: 18,
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { color: '#0F172A', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  addCatBtn: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addCatText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  catRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  catRowText: { color: '#0F172A', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  previewPhone: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18, gap: 14 },
  previewHeader: { backgroundColor: '#111827', borderRadius: 14, padding: 14, gap: 4 },
  previewTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 18 },
  previewSub: { color: '#BEF264', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 },
  previewDish: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  previewDishName: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  previewDishDesc: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12 },
  previewDishPrice: { color: '#059669', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
});
