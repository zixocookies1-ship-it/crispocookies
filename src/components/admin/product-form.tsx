"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { slugify } from "@/lib/helpers";

interface Variant {
  weight: string;
  /** Selling price — the amount charged before any offer or coupon. */
  price: string;
  /** MRP / reference price. Optional; must be >= the selling price. */
  mrp: string;
  stock: string;
  shippingWeightGrams: string;
}

interface Category {
  _id: string;
  name: string;
}

interface ProductData {
  _id: string;
  name: string;
  slug: string;
  category: { _id: string; name: string } | string;
  tags: string[];
  isActive: boolean;
  shortDescription: string;
  fullDescription?: string;
  description?: string;
  images: string[];
  variants: {
    weight: string;
    price: number;
    mrp?: number;
    stock: number;
    shippingWeightGrams?: number;
  }[];
  ingredients: string;
}

interface Props {
  product?: ProductData;
}

const AVAILABLE_TAGS = ["Bestseller", "Eggless", "Gluten-Free", "Veg"];

export default function ProductForm({ product }: Props) {
  const router = useRouter();
  const isEdit = !!product;

  const [name, setName] = useState(product?.name || "");
  const [slug, setSlug] = useState(product?.slug || "");
  const [slugEdited, setSlugEdited] = useState(false);
  const [categoryId, setCategoryId] = useState(
    typeof product?.category === "object" ? product?.category._id : product?.category || ""
  );
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<string[]>(product?.tags || []);
  const [isActive, setIsActive] = useState(product?.isActive ?? true);
  const [shortDescription, setShortDescription] = useState(product?.shortDescription || "");
  const [description, setDescription] = useState(
    product?.description || product?.fullDescription || ""
  );
  const [images, setImages] = useState<string[]>(product?.images || []);
  const [variants, setVariants] = useState<Variant[]>(
    product?.variants?.map((v) => ({
      weight: v.weight,
      price: String(v.price),
      mrp: v.mrp ? String(v.mrp) : "",
      stock: String(v.stock),
      shippingWeightGrams: String(v.shippingWeightGrams ?? ""),
    })) || [{ weight: "", price: "", mrp: "", stock: "", shippingWeightGrams: "" }]
  );
  const [ingredients, setIngredients] = useState(product?.ingredients || "");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [toast, setToast] = useState("");

  useEffect(() => {
    fetch("/api/admin/categories")
      .then((r) => r.json())
      .then((data) => setCategories(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!slugEdited) {
      setSlug(slugify(name));
    }
  }, [name, slugEdited]);

  const toggleTag = (tag: string) => {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const addVariant = () => {
    setVariants([
      ...variants,
      { weight: "", price: "", mrp: "", stock: "", shippingWeightGrams: "" },
    ]);
  };

  const removeVariant = (index: number) => {
    if (variants.length === 1) return;
    setVariants(variants.filter((_, i) => i !== index));
  };

  const updateVariant = (index: number, field: keyof Variant, value: string) => {
    const updated = [...variants];
    updated[index] = { ...updated[index], [field]: value };
    setVariants(updated);
  };

  const handleImageUpload = async (files: FileList | null) => {
    const remaining = 5 - images.length;
    if (!files || files.length === 0 || remaining <= 0) return;
    setUploading(true);
    setUploadError("");

    try {
      for (const file of Array.from(files).slice(0, remaining)) {
        if (!file.type.startsWith("image/")) {
          setUploadError(`${file.name} is not an image file.`);
          continue;
        }
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/admin/upload", {
          method: "POST",
          body: formData,
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || `Upload failed (${res.status})`);
        }
        const data = await res.json();
        if (!data.url) {
          throw new Error("Upload succeeded but no image URL was returned.");
        }
        setImages((prev) => [...prev, data.url]);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const removeImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index));
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!name.trim()) newErrors.name = "Product name is required";
    if (!slug.trim()) newErrors.slug = "Slug is required";
    if (!categoryId) newErrors.category = "Category is required";
    if (variants.length === 0 || variants.every((v) => !v.weight || !v.price)) {
      newErrors.variants = "At least one variant with weight and price is required";
    }
    const weightless = variants.find(
      (v) =>
        (v.weight || v.price) &&
        (!v.shippingWeightGrams || Number(v.shippingWeightGrams) <= 0)
    );
    if (weightless) {
      newErrors.variants =
        "Shipping weight (g) is required for every variant — it is used to calculate delivery charges";
    }

    // The MRP is the reference a "% off" offer is calculated from, so it must
    // never be lower than the selling price.
    const badMrp = variants.find(
      (v) => v.mrp && Number(v.mrp) < Number(v.price)
    );
    if (badMrp) {
      newErrors.variants = `MRP must be greater than or equal to the selling price (${badMrp.weight})`;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async (publish: boolean) => {
    if (!validate()) return;
    setSaving(true);

    const payload = {
      name: name.trim(),
      slug,
      category: categoryId,
      tags,
      isActive: publish,
      shortDescription: shortDescription.trim(),
      description: description.trim(),
      images,
      variants: variants
        .filter((v) => v.weight && v.price)
        .map((v) => ({
          weight: v.weight,
          price: Number(v.price),
          mrp: v.mrp ? Number(v.mrp) : undefined,
          stock: Number(v.stock) || 0,
          shippingWeightGrams: Number(v.shippingWeightGrams) || 0,
        })),
      ingredients: ingredients.trim(),
    };

    try {
      const url = isEdit
        ? `/api/admin/products/${product!._id}`
        : "/api/admin/products";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setToast(isEdit ? "Product updated!" : "Product created!");
        setTimeout(() => router.push("/admin/products"), 1000);
      } else {
        const data = await res.json();
        setToast(data.error || "Failed to save product");
      }
    } catch {
      setToast("Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    handleImageUpload(e.dataTransfer.files);
  };

  return (
    <div className="max-w-4xl space-y-6">
      {toast && (
        <div className="fixed top-4 right-4 bg-[#16A34A] text-white px-4 py-3 rounded-lg shadow-lg z-50 flex items-center gap-2">
          <span>{toast}</span>
          <button onClick={() => setToast("")} className="ml-2 text-white/80 hover:text-white">✕</button>
        </div>
      )}

      {/* Section 1: Basic Info */}
      <div className="card rounded-2xl p-6">
        <h3 className="font-heading font-bold text-black text-lg mb-4">Basic Info</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-black mb-1">Product Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field w-full"
              placeholder="Chocolate Chip Cookies"
            />
            {errors.name && <p className="text-xs text-[#DC2626] mt-1">{errors.name}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-black mb-1">Slug *</label>
            <input
              type="text"
              value={slug}
              onChange={(e) => { setSlug(e.target.value); setSlugEdited(true); }}
              className="input-field w-full"
              placeholder="chocolate-chip-cookies"
            />
            {errors.slug && <p className="text-xs text-[#DC2626] mt-1">{errors.slug}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-black mb-1">Category *</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="input-field w-full"
            >
              <option value="">Select Category</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
            {errors.category && <p className="text-xs text-[#DC2626] mt-1">{errors.category}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-black mb-1">Status</label>
            <button
              type="button"
              onClick={() => setIsActive(!isActive)}
              className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-[#16A34A]/10 text-[#16A34A]"
                  : "bg-gray-100 text-[#666666]"
              }`}
            >
              {isActive ? "Active" : "Draft"}
            </button>
          </div>
        </div>
        <div className="mt-4">
          <label className="block text-sm font-medium text-black mb-2">Tags</label>
          <div className="flex flex-wrap gap-2">
            {AVAILABLE_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  tags.includes(tag)
                    ? "bg-black text-white"
                    : "border border-black text-black hover:bg-black/5"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Section 2: Descriptions */}
      <div className="card rounded-2xl p-6">
        <h3 className="font-heading font-bold text-black text-lg mb-4">Descriptions</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-black mb-1">Short Description</label>
            <textarea
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value.slice(0, 150))}
              className="input-field w-full h-20 resize-none"
              placeholder="Brief description for product cards..."
            />
            <p className="text-xs text-[#666666] mt-1 text-right">{shortDescription.length}/150</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-black mb-1">Full Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-field w-full h-36 resize-y"
              placeholder="Detailed product description..."
            />
          </div>
        </div>
      </div>

      {/* Section 3: Images */}
      <div className="card rounded-2xl p-6">
        <h3 className="font-heading font-bold text-black text-lg mb-4">Images</h3>
        {images.length < 5 && (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => document.getElementById("image-input")?.click()}
            className="border-2 border-dashed border-black/15 rounded-xl p-8 text-center cursor-pointer hover:border-black/40 transition-colors"
          >
            {uploading ? (
              <div className="animate-spin rounded-full h-8 w-8 border-2 border-black border-t-transparent mx-auto" />
            ) : (
              <>
                <p className="text-[#666666] text-sm mb-1">Drag & drop images or click to browse</p>
                <p className="text-xs text-[#666666]/60">Max 5 images</p>
              </>
            )}
            <input
              id="image-input"
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                handleImageUpload(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
        )}
        {errors.images && <p className="text-xs text-[#DC2626] mt-2">{errors.images}</p>}
        {uploadError && <p className="text-xs text-[#DC2626] mt-2">{uploadError}</p>}
        {images.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 mt-4">
            {images.map((img, i) => (
              <div key={i} className="relative group">
                <div className="aspect-square bg-gray-50 rounded-xl flex items-center justify-center text-2xl overflow-hidden">
                  {images[i] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={images[i]} alt={`Product ${i + 1}`} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-[#666666] text-xs">No image</span>
                  )}
                </div>
                {i === 0 && (
                  <span className="absolute top-2 left-2 bg-black text-white text-xs px-2 py-0.5 rounded-full">
                    Main
                  </span>
                )}
                <button
                  onClick={() => removeImage(i)}
                  className="absolute top-2 right-2 w-6 h-6 bg-[#DC2626] text-white rounded-full text-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 4: Variants */}
      <div className="card rounded-2xl p-6">
        <h3 className="font-heading font-bold text-black text-lg mb-4">Variants *</h3>
        <p className="text-xs text-[#666666] mb-3">
          Selling price is what the customer is charged. MRP is the reference the
          % offer is calculated from and must be at least the selling price.
        </p>
        {errors.variants && <p className="text-xs text-[#DC2626] mb-3">{errors.variants}</p>}
        <div className="space-y-3">
          {variants.map((variant, i) => (
            <div key={i} className="flex items-center gap-3 flex-wrap">
              <input
                type="text"
                value={variant.weight}
                onChange={(e) => updateVariant(i, "weight", e.target.value)}
                className="input-field flex-1 min-w-[120px]"
                placeholder="Weight (e.g. 250g)"
              />
              <input
                type="number"
                value={variant.price}
                onChange={(e) => updateVariant(i, "price", e.target.value)}
                className="input-field flex-1 min-w-[100px]"
                placeholder="Selling price (₹)"
                min="0"
              />
              <input
                type="number"
                value={variant.mrp}
                onChange={(e) => updateVariant(i, "mrp", e.target.value)}
                className="input-field flex-1 min-w-[100px]"
                placeholder="MRP (₹)"
                min="0"
                title="Reference price the '% off' offer is calculated from. Leave blank if the selling price is the highest price."
              />
              <input
                type="number"
                value={variant.stock}
                onChange={(e) => updateVariant(i, "stock", e.target.value)}
                className="input-field flex-1 min-w-[100px]"
                placeholder="Stock"
                min="0"
              />
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  value={variant.shippingWeightGrams}
                  onChange={(e) => updateVariant(i, "shippingWeightGrams", e.target.value)}
                  className="input-field flex-1 min-w-[100px]"
                  placeholder="Weight (g)"
                  min="0"
                />
                <span className="text-xs text-[#666666] whitespace-nowrap">g</span>
              </div>
              <button
                onClick={() => removeVariant(i)}
                disabled={variants.length === 1}
                className="text-[#DC2626] hover:text-red-700 disabled:opacity-30 transition-colors text-lg"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        <button onClick={addVariant} className="btn-navy-outline text-sm mt-4">
          + Add Variant
        </button>
      </div>

      {/* Section 5: Ingredients */}
      <div className="card rounded-2xl p-6">
        <h3 className="font-heading font-bold text-black text-lg mb-4">Ingredients</h3>
        <textarea
          value={ingredients}
          onChange={(e) => setIngredients(e.target.value)}
          className="input-field w-full h-24 resize-y"
          placeholder="List of ingredients (optional)"
        />
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3 pb-8">
        <button
          onClick={() => handleSave(false)}
          disabled={saving}
          className="btn-navy-outline text-sm disabled:opacity-50"
        >
          Save as Draft
        </button>
        <button
          onClick={() => handleSave(true)}
          disabled={saving}
          className="btn-gold text-sm disabled:opacity-50"
        >
          {saving ? "Saving..." : "Publish Product"}
        </button>
      </div>
    </div>
  );
}
