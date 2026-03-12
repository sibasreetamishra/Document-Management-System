
package com.dms.notification.controller;

import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/notify")
public class NotificationController{

@PostMapping
public String send(@RequestParam String message){
return "Notification sent: "+message;
}
}
