package com.example.mapserver.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class MapController {

    @GetMapping("/hello")
    public String hello() {
        return "Hello Map Server!";
    }
}