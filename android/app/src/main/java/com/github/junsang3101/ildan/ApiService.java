package com.github.junsang3101.ildan;

import com.kakao.sdk.user.model.User;

import java.util.List;
import retrofit2.Call;
import retrofit2.http.GET;

public interface ApiService {
    @GET("api/users")
    Call<List<User>> getUsers();
    }