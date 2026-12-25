<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\LocationController;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
*/

Route::get('/provinces', [LocationController::class, 'getProvinces']);
Route::get('/cities/{province_id}', [LocationController::class, 'getCities']);
Route::get('/districts/{city_id}', [LocationController::class, 'getDistricts']);
Route::get('/sub-districts/{district_id}', [LocationController::class, 'getSubDistricts']);
Route::get('/search-destination', [LocationController::class, 'searchDestination']); 
