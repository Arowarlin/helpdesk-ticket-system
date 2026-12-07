<?php

namespace App\Models;

use Database\Factories\CategoryFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Category extends Model
{
    /** @use HasFactory<CategoryFactory> */
    use HasFactory;

    protected $fillable = [
        'name',
        'slug',
        'description',
    ];

    protected static function booted(): void
    {
        static::saving(function (Category $category): void {
            if (blank($category->slug)) {
                $base = Str::slug($category->name) ?: 'category';
                $slug = $base;
                $suffix = 2;

                while (static::query()
                    ->where('slug', $slug)
                    ->when($category->exists, fn ($query) => $query->where('id', '!=', $category->id))
                    ->exists()) {
                    $slug = "{$base}-{$suffix}";
                    $suffix++;
                }

                $category->slug = $slug;
            }
        });
    }

    /**
     * @return HasMany<Ticket, $this>
     */
    public function tickets(): HasMany
    {
        return $this->hasMany(Ticket::class);
    }
}
