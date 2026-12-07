
"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/lib/auth-provider';

const demoAccounts = {
  'testuserP@example.com': {
    password: '0808',
    role: 'patient',
    fullName: 'Test Patient',
  },
  'testuserD@example.com': {
    password: '0808',
    role: 'doctor',
    fullName: 'Test Doctor',
  },
} as const;

const loginSchema = z.object({
  email: z.string().email({ message: 'Please enter a valid email.' }),
  password: z.string().min(1, { message: 'Password is required.' }),
  role: z.enum(['patient', 'doctor'], { required_error: 'You need to select a role.' }),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginForm() {
  const router = useRouter();
  const locale = useLocale();
  const { toast } = useToast();
  const { setUserRole, refreshPatientProfile } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const t = useTranslations('LoginForm');
  const tPage = useTranslations('LoginPage');
  const tToast = useTranslations('Toasts');

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: LoginFormValues) => {
    setIsLoading(true);
    const { email, password, role } = data;
    
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const demoAccount = demoAccounts[normalizedEmail as keyof typeof demoAccounts];

      if (demoAccount && demoAccount.password === password) {
        if (demoAccount.role !== role) {
          toast({
            variant: 'destructive',
            title: tToast('invalidCredentialsTitle'),
            description: t('roleLabel') + ' does not match for this account.',
          });
          return;
        }

        const demoUser = {
          id: normalizedEmail === 'testuserp@example.com' ? 'test-patient' : 'test-doctor',
          email: normalizedEmail,
          user_metadata: {
            fullName: demoAccount.fullName,
            role: demoAccount.role,
          },
        };

        localStorage.setItem('healthbridge-demo-user', JSON.stringify(demoUser));
        localStorage.setItem('userRole', demoAccount.role);
        localStorage.setItem('userEmail', normalizedEmail);
        setUserRole(demoAccount.role);

        toast({
          title: tToast('loginSuccessTitle'),
          description: tToast('loginSuccessDescription'),
        });

        window.location.assign(`/${demoAccount.role}/dashboard`);
        return;
      }

      const { data: signInData, error } = await supabase.auth.signInWithPassword({ email, password });
      
      if (error) {
        toast({
          variant: 'destructive',
          title: tToast('invalidCredentialsTitle'),
          description: tToast('invalidCredentialsDescription'),
        });
        return;
      }

      // Check user role in metadata
      const userRole = signInData.user?.user_metadata?.role;
      if (userRole !== role) {
        toast({
          variant: 'destructive',
          title: tToast('invalidCredentialsTitle'),
          description: t('roleLabel') + ' does not match for this account.',
        });
        return;
      }

      // Set user role in AuthProvider (which will also save to localStorage)
      setUserRole(role);
      
      // Store email in localStorage for convenience
      if (typeof window !== 'undefined') {
        localStorage.setItem('userEmail', email);
      }

      // If user is a patient, refresh their profile to ensure it's created/loaded
      if (role === 'patient') {
        try {
          await refreshPatientProfile();
        } catch (error) {
          console.error('Error refreshing patient profile:', error);
          // Don't block login if profile refresh fails
        }
      }

      toast({
        title: tToast('loginSuccessTitle'),
        description: tToast('loginSuccessDescription'),
      });
      
      router.push(`/${role}/dashboard`);
    } catch (error) {
      console.error('Login error:', error);
      toast({
        variant: 'destructive',
        title: tToast('invalidCredentialsTitle'),
        description: 'An unexpected error occurred. Please try again.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-6">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("emailLabel")}</FormLabel>
              <FormControl>
                <Input placeholder={t("emailPlaceholder")} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
                <div className="flex items-center">
                    <FormLabel>{t("passwordLabel")}</FormLabel>
                    <Link href="#" className="ml-auto inline-block text-sm text-primary hover:underline">
                        {tPage("forgotPassword")}
                    </Link>
                </div>
              <FormControl>
                <Input type="password" placeholder="••••••••" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="role"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("roleLabel")}</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder={t("rolePlaceholder")} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="patient">{t("patient")}</SelectItem>
                  <SelectItem value="doctor">{t("doctor")}</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {tPage("login")}
        </Button>
        <div className="mt-4 text-center text-sm">
          {tPage("noAccount")}{' '}
          <Link href="/signup" className="underline text-primary">
            {tPage("signUp")}
          </Link>
        </div>
      </form>
    </Form>
  );
}
